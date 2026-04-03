from __future__ import annotations

import asyncio
import json
import logging
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import select

from app.database import async_session, engine
from app.models import Base, Message, SearchTask
from app.routers import admin as admin_router
from app.routers import auth as auth_router
from app.routers import chat as chat_router
from app.routers import files as files_router
from app.routers import sessions as sessions_router
from app.routers import source_lists as source_lists_router
from app.routers.auth import seed_users
from app.services import parallel_search
from app.services.docx_generator import generate_docx
from app.services.excel_generator import generate_excel

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
POLL_INTERVAL_SECONDS = 60


async def _poll_pending_tasks() -> None:
    """Background worker: poll Parallel API for running search tasks."""
    while True:
        try:
            await asyncio.sleep(POLL_INTERVAL_SECONDS)
            async with async_session() as db:
                result = await db.execute(
                    select(SearchTask).where(SearchTask.status == "running")
                )
                running_tasks = result.scalars().all()

                for task in running_tasks:
                    if not task.parallel_run_id:
                        continue
                    try:
                        status_data = await parallel_search.check_status(task.parallel_run_id)
                        logger.info(
                            "Task %s (run %s): status=%s",
                            task.id,
                            task.parallel_run_id,
                            status_data["status"],
                        )

                        if status_data["status"] == "completed":
                            await _process_completed_task(task, db)
                        elif status_data["status"] == "failed":
                            task.status = "failed"
                            task.error_message = "; ".join(
                                status_data.get("warnings", ["Unknown error"])
                            )
                            task.completed_at = datetime.now(timezone.utc)
                            await db.commit()

                            # Notify in session
                            err_msg = Message(
                                session_id=task.session_id,
                                role="assistant",
                                content=f"❌ Поиск (ID: {task.id}) завершился с ошибкой: {task.error_message}",
                            )
                            db.add(err_msg)
                            await db.commit()

                    except Exception as e:
                        logger.error("Error polling task %s: %s", task.id, e)

        except asyncio.CancelledError:
            logger.info("Background poller cancelled")
            break
        except Exception as e:
            logger.error("Background poller error: %s", e)


def _extract_content(result_data: dict) -> tuple:
    """Extract and normalize content + basis from Parallel result."""
    raw_content = result_data.get("output", {}).get("content")
    basis = result_data.get("output", {}).get("basis")
    content = raw_content
    if isinstance(raw_content, dict) and "items" not in raw_content:
        text_val = raw_content.get("output") or raw_content.get("text") or raw_content.get("result")
        if isinstance(text_val, str):
            content = text_val
        elif not any(isinstance(v, list) for v in raw_content.values()):
            content = "\n\n".join(str(v) for v in raw_content.values() if v)
    return content, basis


async def _process_completed_task(task: SearchTask, db) -> None:
    """Fetch results from Parallel. For batch tasks, wait for all to complete then merge."""
    try:
        result_data = await parallel_search.get_result(task.parallel_run_id)
    except Exception as e:
        task.status = "failed"
        task.error_message = f"Ошибка получения результатов: {e}"
        task.completed_at = datetime.now(timezone.utc)
        await db.commit()
        return

    task.result_json = json.dumps(result_data, ensure_ascii=False)
    task.status = "completed"
    task.completed_at = datetime.now(timezone.utc)
    await db.commit()

    # If part of a batch group — check if ALL tasks in group are done
    if task.batch_group_id:
        group_result = await db.execute(
            select(SearchTask).where(SearchTask.batch_group_id == task.batch_group_id)
        )
        group_tasks = group_result.scalars().all()
        all_completed = all(t.status in ("completed", "failed") for t in group_tasks)

        if not all_completed:
            logger.info("Batch task %s done, waiting for others in group %s", task.id, task.batch_group_id)
            return

        # All tasks in group completed — merge results
        logger.info("All %d batch tasks completed for group %s, merging", len(group_tasks), task.batch_group_id)
        await _merge_batch_results(group_tasks, db)
        return

    # Single (non-batch) task — process normally
    await _finalize_single_task(task, result_data, db)


async def _merge_batch_results(tasks: list[SearchTask], db) -> None:
    """Merge results from all batch tasks into one file + one message."""
    all_items = []
    all_basis = []
    session_id = tasks[0].session_id
    params = json.loads(tasks[0].search_params_json)
    search_type = params.get("search_type", "news")

    for t in tasks:
        if t.status != "completed" or not t.result_json:
            continue
        result_data = json.loads(t.result_json)
        content, basis = _extract_content(result_data)
        if isinstance(content, dict):
            all_items.extend(content.get("items", []))
        if basis:
            all_basis.extend(basis)

    # Deduplicate by URL if available
    seen_urls = set()
    unique_items = []
    for item in all_items:
        url = item.get("url", "")
        if url and url in seen_urls:
            continue
        if url:
            seen_urls.add(url)
        unique_items.append(item)

    # Generate merged Excel
    merged_task = tasks[0]  # Use first task as the "main" one for file reference
    filename = f"search_merged_{merged_task.batch_group_id[:8]}.xlsx"
    search_params_header = {
        "Тип": search_type,
        "Источники": params.get("source_list_name", ""),
        "Батчей": str(len(tasks)),
        "Дата": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"),
    }
    file_path = await generate_excel(
        items=unique_items,
        search_type=search_type,
        output_dir=DATA_DIR,
        filename=filename,
        custom_columns=params.get("custom_columns"),
        basis=all_basis if params.get("include_basis", True) else None,
        search_params=search_params_header,
    )
    merged_task.file_path = file_path.name
    await db.commit()

    # Build summary
    summary_parts = [f"✅ **Поиск завершён!** ({len(tasks)} батчей объединены)\n"]
    summary_parts.append(f"Найдено результатов: **{len(unique_items)}** (из {len(all_items)} до дедупликации)\n")
    for item in unique_items[:5]:
        title = item.get("title") or item.get("event_name") or ""
        summary_parts.append(f"- {title}")
    if len(unique_items) > 5:
        summary_parts.append(f"\n...и ещё {len(unique_items) - 5}")
    summary_parts.append(f"\n📥 [Скачать Excel-отчёт](/api/files/{merged_task.id})")

    result_msg = Message(
        session_id=session_id,
        role="assistant",
        content="\n".join(summary_parts),
        metadata_json=json.dumps(
            {"type": "search_result", "task_id": merged_task.id, "file_id": merged_task.id},
            ensure_ascii=False,
        ),
    )
    db.add(result_msg)
    await db.commit()
    logger.info("Batch group %s merged: %d items from %d tasks", merged_task.batch_group_id, len(unique_items), len(tasks))


async def _finalize_single_task(task: SearchTask, result_data: dict, db) -> None:
    """Generate file and message for a single (non-batch) completed task."""
    params = json.loads(task.search_params_json)
    search_type = params.get("search_type", "research")
    content, basis = _extract_content(result_data)

    if search_type in ("news", "events") and isinstance(content, dict):
        items = content.get("items", [])
        if items:
            filename = f"search_{task.id}.xlsx"
            search_params_header = {
                "Тип": search_type,
                "Дата": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"),
            }
            file_path = await generate_excel(
                items=items,
                search_type=search_type,
                output_dir=DATA_DIR,
                filename=filename,
                custom_columns=params.get("custom_columns"),
                basis=basis if params.get("include_basis", True) else None,
                search_params=search_params_header,
            )
            task.file_path = file_path.name

    elif search_type == "research" and isinstance(content, str):
        filename = f"report_{task.id}.docx"
        file_path = await generate_docx(
            content=content,
            output_dir=DATA_DIR,
            filename=filename,
            title="Аналитический отчёт",
            basis=basis if params.get("include_basis", True) else None,
        )
        task.file_path = file_path.name

    await db.commit()

    summary_parts = ["✅ **Поиск завершён!**\n"]
    if search_type == "research" and isinstance(content, str):
        summary_parts.append(content[:1500])
        if len(content) > 1500:
            summary_parts.append("\n\n*... (полный текст в файле)*")
    elif isinstance(content, dict):
        items = content.get("items", [])
        summary_parts.append(f"Найдено результатов: **{len(items)}**\n")
        for item in items[:5]:
            title = item.get("title") or item.get("event_name") or ""
            summary_parts.append(f"- {title}")
        if len(items) > 5:
            summary_parts.append(f"\n...и ещё {len(items) - 5}")

    if task.file_path:
        ext = Path(task.file_path).suffix.upper().lstrip(".")
        label = "Excel-отчёт" if ext == "XLSX" else "Отчёт (DOCX)"
        summary_parts.append(f"\n📥 [Скачать {label}](/api/files/{task.id})")

    result_msg = Message(
        session_id=task.session_id,
        role="assistant",
        content="\n".join(summary_parts),
        metadata_json=json.dumps(
            {"type": "search_result", "task_id": task.id, "file_id": task.id if task.file_path else None},
            ensure_ascii=False,
        ),
    )
    db.add(result_msg)
    await db.commit()
    logger.info("Task %s completed, results saved", task.id)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Ensure data/ directory exists
    DATA_DIR.mkdir(exist_ok=True)

    # Create all tables
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    # Seed default users
    async with async_session() as db:
        await seed_users(db)

    # Start background poller
    poller_task = asyncio.create_task(_poll_pending_tasks())
    logger.info("Background poller started")

    yield

    poller_task.cancel()
    try:
        await poller_task
    except asyncio.CancelledError:
        pass

    await engine.dispose()


app = FastAPI(
    title="Search Assistant API",
    version="0.1.0",
    lifespan=lifespan,
)

# CORS -- allow all in dev mode
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(admin_router.router)
app.include_router(auth_router.router)
app.include_router(sessions_router.router)
app.include_router(chat_router.router)
app.include_router(files_router.router)
app.include_router(source_lists_router.router)


# Health check
@app.get("/api/health", tags=["health"])
async def health():
    return {"status": "ok"}


# Separate messages endpoint (frontend needs /api/sessions/{id}/messages)
@app.get("/api/sessions/{session_id}/messages", tags=["sessions"])
async def get_session_messages(session_id: str):
    from app.auth import get_current_user, bearer_scheme
    from app.database import get_db

    # This is a convenience route - actual auth handled in sessions router
    # For now, return messages without auth check (will be called from authenticated frontend)
    async with async_session() as db:
        msgs = await db.execute(
            select(Message).where(Message.session_id == session_id).order_by(Message.created_at)
        )
        messages = msgs.scalars().all()
        return [
            {
                "id": m.id,
                "role": m.role,
                "content": m.content,
                "metadata_json": m.metadata_json,
                "created_at": m.created_at.isoformat() if m.created_at else None,
            }
            for m in messages
            # Filter out tool-related messages that shouldn't be shown in chat
            if not (m.metadata_json and "tool_call_id" in m.metadata_json)
            and not (m.metadata_json and "tool_calls" in m.metadata_json)
        ]


# Check if session has pending/running tasks (for frontend polling)
@app.get("/api/sessions/{session_id}/status", tags=["sessions"])
async def get_session_status(session_id: str):
    async with async_session() as db:
        result = await db.execute(
            select(SearchTask).where(
                SearchTask.session_id == session_id,
                SearchTask.status == "running",
            )
        )
        running = result.scalars().all()
        return {
            "has_running_tasks": len(running) > 0,
            "running_count": len(running),
        }


# Mount frontend static files if built
_frontend_dist = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
if _frontend_dist.is_dir():
    app.mount("/", StaticFiles(directory=str(_frontend_dist), html=True), name="frontend")
