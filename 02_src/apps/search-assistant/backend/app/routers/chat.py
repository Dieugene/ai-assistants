from __future__ import annotations

import asyncio
import json
import logging
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sse_starlette.sse import EventSourceResponse

from app.auth import get_current_user
from app.database import get_db, async_session
from app.models import Message, SearchTask, Session, SourceList, User
from app.prompts.system import SEARCH_ASSISTANT_SYSTEM_PROMPT
from app.services import llm, parallel_search
from app.services.docx_generator import generate_docx
from app.services.excel_generator import generate_excel

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/chat", tags=["chat"])

DATA_DIR = Path(__file__).resolve().parent.parent.parent / "data"

MAX_HISTORY_MESSAGES = 50


class ChatRequest(BaseModel):
    content: str
    source_list_id: int | None = None


async def _generate_session_title(user_message: str) -> str:
    """Generate a short session title from the first user message using LLM."""
    try:
        title = await llm.single_chat([
            {
                "role": "system",
                "content": (
                    "Извлеки предмет поиска или тему из сообщения пользователя. "
                    "Верни ТОЛЬКО короткий заголовок (3-7 слов, без кавычек, без точки в конце). "
                    "Если тема не ясна, верни краткую суть запроса. "
                    "Примеры: 'ESG мероприятия июль-сентябрь 2026', 'Новости корпоративного управления', 'Обзор рынка электромобилей'."
                ),
            },
            {"role": "user", "content": user_message},
        ])
        title = title.strip().strip('"\'').strip()
        if title and len(title) <= 100:
            return title
    except Exception as e:
        logger.warning("Failed to generate session title: %s", e)
    return user_message[:80]


async def _build_llm_messages(history: list[Message], session_id: str, db: AsyncSession) -> list[dict]:
    """Build the messages array for the LLM from DB history."""

    task_result = await db.execute(
        select(SearchTask).where(SearchTask.session_id == session_id)
    )
    tasks = task_result.scalars().all()
    tasks_context = ""
    if tasks:
        task_lines = []
        for t in tasks:
            task_lines.append(f"- Задача #{t.id}: статус={t.status}"
                              + (f", файл=/api/files/{t.id}" if t.file_path else "")
                              + (f", ошибка: {t.error_message}" if t.error_message else ""))
        tasks_context = "\n\n## Текущие задачи поиска в этой сессии\n" + "\n".join(task_lines)

    system_content = SEARCH_ASSISTANT_SYSTEM_PROMPT + tasks_context
    messages = [{"role": "system", "content": system_content}]

    for msg in history[-MAX_HISTORY_MESSAGES:]:
        if msg.metadata_json:
            try:
                meta = json.loads(msg.metadata_json)
                if "tool_calls" in meta or "tool_call_id" in meta:
                    continue
            except json.JSONDecodeError:
                pass

        if msg.role in ("user", "assistant") and msg.content:
            messages.append({"role": msg.role, "content": msg.content})

    return messages


async def _execute_tool(
    tool_name: str,
    tool_args: dict,
    session_id: str,
    db: AsyncSession,
    source_list_id: int | None = None,
) -> str:
    """Execute a tool call and return the result as a string."""

    if tool_name == "create_search":
        return await _tool_create_search(tool_args, session_id, db, source_list_id)
    elif tool_name == "get_search_status":
        return await _tool_get_search_status(tool_args, db)
    elif tool_name == "reformat_results":
        return await _tool_reformat_results(tool_args, session_id, db)
    else:
        return json.dumps({"error": f"Unknown tool: {tool_name}"}, ensure_ascii=False)


async def _tool_create_search(
    args: dict, session_id: str, db: AsyncSession, source_list_id: int | None = None,
) -> str:
    """Create a Parallel search task. Requires confirmed=true to actually launch."""
    search_prompt = args.get("search_prompt", "")
    search_type = args.get("search_type", "research")
    processor = args.get("processor", "pro")
    custom_columns = args.get("custom_columns")
    include_basis = args.get("include_basis", True)
    confirmed = args.get("confirmed", False)

    # Load source list if selected by user
    source_list_name = None
    source_urls: list[str] = []
    if source_list_id:
        sl_result = await db.execute(select(SourceList).where(SourceList.id == source_list_id))
        sl = sl_result.scalar_one_or_none()
        if sl:
            source_list_name = sl.name
            source_urls = json.loads(sl.urls_json)

    batch_count = max(1, (len(source_urls) + 9) // 10) if source_urls else 1
    estimated_time = {"core": "1-5 минут", "pro": "3-9 минут", "ultra": "5-25 минут"}.get(
        processor, "5-25 минут"
    )

    # If not confirmed — return params for LLM to present to user
    if not confirmed:
        result_data: dict = {
            "status": "awaiting_confirmation",
            "params": {
                "search_prompt": search_prompt[:200] + ("..." if len(search_prompt) > 200 else ""),
                "search_type": search_type,
                "processor": processor,
                "include_basis": include_basis,
                "estimated_time": estimated_time,
            },
            "message": "Параметры поиска сформированы. Покажи их пользователю и дождись подтверждения. Не дублируй параметры — просто скажи что готово и жди ответа.",
        }
        if source_urls:
            result_data["source_list"] = {
                "name": source_list_name,
                "url_count": len(source_urls),
                "batch_count": batch_count,
                "cost_note": f"Будет выполнено {batch_count} запросов (по батчам из 10 источников).",
            }
        if custom_columns:
            result_data["params"]["custom_columns"] = [c.get("title", c.get("name")) for c in custom_columns]
        return json.dumps(result_data, ensure_ascii=False)

    # Confirmed — launch search
    output_schema = parallel_search.build_output_schema(search_type, custom_columns)

    if include_basis and search_type != "research":
        search_prompt += "\n\nВсе результаты должны быть на русском языке."

    # If source list — batch by 10 domains
    if source_urls and len(source_urls) > 10:
        return await _launch_batched_search(
            search_prompt, search_type, processor, custom_columns,
            include_basis, output_schema, source_urls, source_list_name,
            session_id, db,
        )

    # Single request (no source list or <=10 URLs)
    try:
        create_kwargs: dict = {
            "search_prompt": search_prompt,
            "processor": processor,
            "output_schema": output_schema,
        }
        if source_urls:
            create_kwargs["source_domains"] = source_urls
        result = await parallel_search.create_task(**create_kwargs)
    except Exception as e:
        logger.error("Failed to create Parallel task: %s", e)
        return json.dumps({"error": f"Не удалось создать задачу поиска: {e}"}, ensure_ascii=False)

    search_task = SearchTask(
        session_id=session_id,
        parallel_run_id=result["run_id"],
        status="running",
        search_params_json=json.dumps(
            {
                "search_prompt": search_prompt,
                "search_type": search_type,
                "processor": processor,
                "custom_columns": custom_columns,
                "include_basis": include_basis,
                "source_list_name": source_list_name,
            },
            ensure_ascii=False,
        ),
    )
    db.add(search_task)
    await db.commit()
    await db.refresh(search_task)

    return json.dumps(
        {
            "success": True,
            "task_id": search_task.id,
            "status": "running",
            "estimated_time": estimated_time,
            "message": f"Поиск запущен (ID: {search_task.id}). Ожидаемое время: {estimated_time}.",
        },
        ensure_ascii=False,
    )


async def _launch_batched_search(
    search_prompt: str, search_type: str, processor: str,
    custom_columns: list | None, include_basis: bool,
    output_schema: dict | None, source_urls: list[str],
    source_list_name: str | None, session_id: str, db: AsyncSession,
) -> str:
    """Launch multiple Parallel tasks batched by 10 source domains."""
    import uuid
    batches = [source_urls[i:i + 10] for i in range(0, len(source_urls), 10)]
    batch_group_id = str(uuid.uuid4())
    created_tasks = []
    errors = []

    for batch_idx, batch_domains in enumerate(batches):
        try:
            result = await parallel_search.create_task(
                search_prompt=search_prompt,
                processor=processor,
                output_schema=output_schema,
                source_domains=batch_domains,
            )
            task = SearchTask(
                session_id=session_id,
                parallel_run_id=result["run_id"],
                status="running",
                batch_group_id=batch_group_id,
                search_params_json=json.dumps(
                    {
                        "search_prompt": search_prompt,
                        "search_type": search_type,
                        "processor": processor,
                        "custom_columns": custom_columns,
                        "include_basis": include_basis,
                        "source_list_name": source_list_name,
                        "batch_index": batch_idx,
                        "batch_total": len(batches),
                        "batch_domains": batch_domains,
                    },
                    ensure_ascii=False,
                ),
            )
            db.add(task)
            await db.commit()
            await db.refresh(task)
            created_tasks.append(task.id)
        except Exception as e:
            errors.append(f"Батч {batch_idx + 1}: {e}")

    estimated_time = {"core": "1-5 минут", "pro": "3-9 минут", "ultra": "5-25 минут"}.get(
        processor, "5-25 минут"
    )

    return json.dumps(
        {
            "success": len(created_tasks) > 0,
            "task_ids": created_tasks,
            "batch_count": len(batches),
            "status": "running",
            "estimated_time": estimated_time,
            "source_list": source_list_name,
            "message": (
                f"Запущено {len(created_tasks)} из {len(batches)} батчей "
                f"({len(source_urls)} источников). "
                f"Ожидаемое время: {estimated_time} на батч."
            ),
            "errors": errors if errors else None,
        },
        ensure_ascii=False,
    )


async def _tool_get_search_status(args: dict, db: AsyncSession) -> str:
    """Check status of a search task."""
    task_id = args.get("task_id")
    if not task_id:
        return json.dumps({"error": "task_id is required"}, ensure_ascii=False)

    result = await db.execute(select(SearchTask).where(SearchTask.id == task_id))
    task = result.scalar_one_or_none()

    if task is None:
        return json.dumps({"error": f"Задача {task_id} не найдена"}, ensure_ascii=False)

    if task.status == "running" and task.parallel_run_id:
        try:
            status_data = await parallel_search.check_status(task.parallel_run_id)
            if status_data["status"] == "completed":
                task.status = "completed"
                task.completed_at = datetime.now(timezone.utc)
                await db.commit()
            elif status_data["status"] == "failed":
                task.status = "failed"
                task.error_message = "; ".join(status_data.get("warnings", ["Unknown error"]))
                await db.commit()
        except Exception as e:
            logger.error("Status check failed for %s: %s", task.parallel_run_id, e)

    await db.refresh(task)

    response: dict = {"task_id": task.id, "status": task.status}

    if task.status == "completed":
        response["message"] = "Поиск завершён! Результаты готовы."
        if task.file_path:
            response["file_id"] = task.id
            response["file_name"] = Path(task.file_path).name
            response["download_url"] = f"/api/files/{task.id}"
    elif task.status == "failed":
        response["message"] = f"Поиск завершился с ошибкой: {task.error_message}"
    elif task.status == "running":
        response["message"] = "Поиск ещё выполняется. Подождите, пожалуйста."

    return json.dumps(response, ensure_ascii=False)


async def _tool_reformat_results(args: dict, session_id: str, db: AsyncSession) -> str:
    """Reformat results from an existing search task into a different format."""
    task_id = args.get("task_id")
    output_format = args.get("output_format", "excel")
    custom_columns = args.get("custom_columns")
    include_basis = args.get("include_basis", True)

    if not task_id:
        return json.dumps({"error": "task_id is required"}, ensure_ascii=False)

    result = await db.execute(select(SearchTask).where(SearchTask.id == task_id))
    task = result.scalar_one_or_none()

    if task is None:
        return json.dumps({"error": f"Задача {task_id} не найдена"}, ensure_ascii=False)
    if task.status != "completed" or not task.result_json:
        return json.dumps({"error": "Результаты ещё не готовы или отсутствуют"}, ensure_ascii=False)

    result_data = json.loads(task.result_json)
    raw_content = result_data.get("output", {}).get("content")
    basis = result_data.get("output", {}).get("basis")
    params = json.loads(task.search_params_json)
    search_type = params.get("search_type", "research")

    # Normalize content
    if isinstance(raw_content, dict) and "items" not in raw_content:
        text_val = raw_content.get("output") or raw_content.get("text") or raw_content.get("result")
        content_text = text_val if isinstance(text_val, str) else "\n".join(str(v) for v in raw_content.values() if v)
        content_items = None
    elif isinstance(raw_content, dict):
        content_items = raw_content.get("items", [])
        content_text = None
    elif isinstance(raw_content, str):
        content_text = raw_content
        content_items = None
    else:
        return json.dumps({"error": "Нет данных для переформатирования"}, ensure_ascii=False)

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    file_path = None
    response_msg = ""

    if output_format == "excel" and content_items:
        filename = f"reformat_{task.id}_{int(datetime.now(timezone.utc).timestamp())}.xlsx"
        fp = await generate_excel(
            items=content_items,
            search_type=search_type,
            output_dir=DATA_DIR,
            filename=filename,
            custom_columns=custom_columns,
            basis=basis if include_basis else None,
        )
        file_path = fp.name
        response_msg = f"Excel-файл создан: {len(content_items)} записей"

    elif output_format == "docx" and content_text:
        filename = f"reformat_{task.id}_{int(datetime.now(timezone.utc).timestamp())}.docx"
        fp = await generate_docx(
            content=content_text,
            output_dir=DATA_DIR,
            filename=filename,
            title="Переформатированный отчёт",
            basis=basis if include_basis else None,
        )
        file_path = fp.name
        response_msg = "DOCX-файл создан"

    elif output_format == "docx" and content_items:
        # Convert items to text for DOCX
        text_lines = []
        for item in content_items:
            parts = []
            for k, v in item.items():
                if v:
                    parts.append(f"**{k}**: {v}")
            text_lines.append("\n".join(parts))
        combined_text = "\n\n---\n\n".join(text_lines)
        filename = f"reformat_{task.id}_{int(datetime.now(timezone.utc).timestamp())}.docx"
        fp = await generate_docx(
            content=combined_text,
            output_dir=DATA_DIR,
            filename=filename,
            title="Переформатированный отчёт",
            basis=basis if include_basis else None,
        )
        file_path = fp.name
        response_msg = f"DOCX-файл создан из {len(content_items)} записей"

    elif output_format == "text":
        if content_text:
            response_msg = content_text[:3000]
        elif content_items:
            lines = []
            for i, item in enumerate(content_items, 1):
                title = item.get("title") or item.get("event_name") or item.get("organizer", f"#{i}")
                lines.append(f"**{i}. {title}**")
                for k, v in item.items():
                    if v and k not in ("title", "event_name"):
                        lines.append(f"  {k}: {v}")
                lines.append("")
            response_msg = "\n".join(lines[:200])  # limit
        else:
            response_msg = "Нет данных для отображения"

    # Save new file reference if generated
    if file_path:
        # Create a new SearchTask entry for the reformatted file
        new_task = SearchTask(
            session_id=session_id,
            parallel_run_id=task.parallel_run_id,
            status="completed",
            search_params_json=json.dumps({
                "search_type": search_type,
                "reformatted_from": task.id,
                "output_format": output_format,
            }, ensure_ascii=False),
            result_json=task.result_json,
            file_path=file_path,
            completed_at=datetime.now(timezone.utc),
        )
        db.add(new_task)
        await db.commit()
        await db.refresh(new_task)

        return json.dumps({
            "success": True,
            "message": response_msg,
            "file_id": new_task.id,
            "file_name": file_path,
            "download_url": f"/api/files/{new_task.id}",
        }, ensure_ascii=False)

    return json.dumps({
        "success": True,
        "message": response_msg,
        "format": output_format,
    }, ensure_ascii=False)


def _tool_status_text(tool_name: str, args: dict) -> str:
    """Generate a status text for the user while a tool is executing."""
    if tool_name == "create_search":
        confirmed = args.get("confirmed", False)
        if not confirmed:
            return "\n\n📋 *Формирую параметры поиска...*\n\n"
        search_type = args.get("search_type", "")
        type_label = {"news": "новостей", "events": "мероприятий", "research": "информации"}.get(
            search_type, "информации"
        )
        return f"\n\n🔍 *Запускаю поиск {type_label}...*\n\n"
    elif tool_name == "get_search_status":
        return "\n\n⏳ *Проверяю статус поиска...*\n\n"
    elif tool_name == "reformat_results":
        return "\n\n📄 *Переформатирую результаты...*\n\n"
    return ""


async def _run_llm_pipeline(
    session_id: str,
    history: list[Message],
    queue: asyncio.Queue,
    source_list_id: int | None = None,
) -> None:
    """
    Run LLM processing in a background task.
    Writes chunks to queue for SSE streaming.
    Saves result to DB regardless of whether frontend is listening.
    """
    async with async_session() as db:
        llm_messages = await _build_llm_messages(history, session_id, db)
        full_response = ""
        max_tool_rounds = 5

        try:
            for _round in range(max_tool_rounds):
                has_tool_calls = False

                async for chunk in llm.stream_chat(llm_messages):
                    if chunk["type"] == "text_delta":
                        full_response += chunk["content"]
                        await queue.put({"content": chunk["content"]})

                    elif chunk["type"] == "tool_calls":
                        has_tool_calls = True
                        tool_calls = chunk["tool_calls"]

                        # Save tool_calls message
                        tc_msg = Message(
                            session_id=session_id,
                            role="assistant",
                            content="",
                            metadata_json=json.dumps({"tool_calls": tool_calls}, ensure_ascii=False),
                        )
                        db.add(tc_msg)
                        await db.commit()

                        llm_messages.append({"role": "assistant", "content": None, "tool_calls": tool_calls})

                        # Execute each tool
                        for tc in tool_calls:
                            func_name = tc["function"]["name"]
                            try:
                                func_args = json.loads(tc["function"]["arguments"])
                            except json.JSONDecodeError:
                                func_args = {}

                            status_text = _tool_status_text(func_name, func_args)
                            if status_text:
                                full_response += status_text
                                await queue.put({"content": status_text})

                            tool_result = await _execute_tool(func_name, func_args, session_id, db, source_list_id)

                            tool_msg = Message(
                                session_id=session_id,
                                role="assistant",
                                content=tool_result,
                                metadata_json=json.dumps(
                                    {"tool_call_id": tc["id"], "tool_name": func_name},
                                    ensure_ascii=False,
                                ),
                            )
                            db.add(tool_msg)
                            await db.commit()

                            llm_messages.append({
                                "role": "tool",
                                "tool_call_id": tc["id"],
                                "name": func_name,
                                "content": tool_result,
                            })

                if not has_tool_calls:
                    break

        except Exception as e:
            logger.error("LLM error: %s", e)
            error_text = f"⚠️ Ошибка LLM: {e}"
            full_response += error_text
            await queue.put({"content": error_text})

        # Always save final message to DB
        if full_response.strip():
            final_msg = Message(
                session_id=session_id,
                role="assistant",
                content=full_response,
            )
            db.add(final_msg)
            await db.commit()
            await queue.put({"done": True, "message_id": final_msg.id})
        else:
            await queue.put({"done": True})


@router.post("/{session_id}")
async def chat(
    session_id: str,
    body: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Verify session belongs to user
    result = await db.execute(
        select(Session).where(Session.id == session_id, Session.user_id == current_user.id)
    )
    session = result.scalar_one_or_none()
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")

    # Save user message
    user_msg = Message(session_id=session_id, role="user", content=body.content)
    db.add(user_msg)
    await db.commit()

    # Update session title from first message
    msg_count_result = await db.execute(
        select(Message).where(Message.session_id == session_id, Message.role == "user")
    )
    user_messages = msg_count_result.scalars().all()
    if len(user_messages) <= 1 and session.title == "Новый поиск":
        try:
            session.title = await _generate_session_title(body.content)
        except Exception:
            session.title = body.content[:80]
        await db.commit()

    # Load history
    history_result = await db.execute(
        select(Message).where(Message.session_id == session_id).order_by(Message.created_at)
    )
    history = list(history_result.scalars().all())

    # Start LLM processing as background task (survives SSE disconnect)
    queue: asyncio.Queue = asyncio.Queue()
    llm_task = asyncio.create_task(_run_llm_pipeline(session_id, history, queue, body.source_list_id))

    async def event_generator():
        try:
            while True:
                try:
                    item = await asyncio.wait_for(queue.get(), timeout=120)
                except asyncio.TimeoutError:
                    yield {"data": json.dumps({"content": ""}, ensure_ascii=False)}
                    continue

                if item.get("done"):
                    msg_id = item.get("message_id")
                    if msg_id:
                        yield {
                            "data": json.dumps({"message_id": msg_id}, ensure_ascii=False),
                            "event": "done",
                        }
                    else:
                        yield {"data": "[DONE]"}
                    break

                if "content" in item:
                    yield {
                        "data": json.dumps({"content": item["content"]}, ensure_ascii=False),
                    }
        except asyncio.CancelledError:
            # Frontend disconnected — LLM task continues in background
            logger.info("SSE client disconnected for session %s, LLM continues in background", session_id)

    return EventSourceResponse(event_generator())
