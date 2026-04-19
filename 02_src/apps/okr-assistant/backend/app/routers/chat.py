from __future__ import annotations

import asyncio
import json
import logging
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sse_starlette.sse import EventSourceResponse

from app.auth import get_current_user
from app.database import async_session, get_db
from app.models import Artifact, Contour, Message, User
from app.prompts.okr_system import OKR_SYSTEM_PROMPT
from app.services import llm
from app.services.tools import execute_tool

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/chat", tags=["chat"])


MAX_TOOL_ROUNDS = 5
MAX_HISTORY_MESSAGES = 60
SSE_IDLE_TIMEOUT = 120  # seconds


class ChatRequest(BaseModel):
    message: str


def _artifact_public(a: Artifact) -> dict[str, Any]:
    try:
        data = json.loads(a.data_json) if isinstance(a.data_json, str) else (a.data_json or {})
    except json.JSONDecodeError:
        data = {}
    return {
        "id": a.id,
        "kind": a.kind,
        "parent_id": a.parent_id,
        "position": a.position,
        "data_json": data,
    }


async def _build_contour_state(db: AsyncSession, contour: Contour) -> str:
    """Produce a compact JSON snapshot of contour state for LLM priming."""
    res = await db.execute(
        select(Artifact)
        .where(Artifact.contour_id == contour.id)
        .order_by(Artifact.position, Artifact.created_at)
    )
    artifacts = [_artifact_public(a) for a in res.scalars().all()]
    state = {
        "contour": {
            "id": contour.id,
            "level": contour.level,
            "horizon": contour.horizon,
            "title": contour.title,
            "phase": contour.phase,
            "status": contour.status,
        },
        "artifacts": artifacts,
    }
    return json.dumps(state, ensure_ascii=False, indent=2)


async def _build_llm_messages(
    db: AsyncSession, contour: Contour, user_message: str
) -> list[dict[str, Any]]:
    """Build the OpenAI chat messages list: system + contour snapshot + history + user turn.

    Note: the user_message has ALREADY been persisted by the caller, so the
    history query below includes it — we don't append it again.
    """
    state_json = await _build_contour_state(db, contour)

    messages: list[dict[str, Any]] = [
        {"role": "system", "content": OKR_SYSTEM_PROMPT},
        {
            "role": "system",
            "content": (
                f"Текущий контур: level={contour.level}, horizon={contour.horizon}, "
                f"title={contour.title!r}, phase={contour.phase}, status={contour.status}.\n\n"
                f"Текущее состояние (JSON):\n{state_json}"
            ),
        },
    ]

    hist_res = await db.execute(
        select(Message)
        .where(Message.contour_id == contour.id)
        .order_by(Message.created_at)
    )
    history = list(hist_res.scalars().all())[-MAX_HISTORY_MESSAGES:]

    for msg in history:
        if msg.role == "user":
            messages.append({"role": "user", "content": msg.content})
        elif msg.role == "system":
            # Inline-edit echo or other system-level signals the LLM should see.
            messages.append({"role": "system", "content": msg.content})
        elif msg.role == "assistant":
            item: dict[str, Any] = {"role": "assistant", "content": msg.content or ""}
            if msg.tool_calls_json:
                try:
                    tcs = json.loads(msg.tool_calls_json)
                    # Convert our storage shape -> OpenAI shape with stringified arguments
                    item["tool_calls"] = [
                        {
                            "id": tc["id"],
                            "type": "function",
                            "function": {
                                "name": tc["name"],
                                "arguments": json.dumps(
                                    tc.get("arguments", {}), ensure_ascii=False
                                ),
                            },
                        }
                        for tc in tcs
                    ]
                    # OpenAI expects content None when tool_calls present
                    if not item["content"]:
                        item["content"] = None
                except json.JSONDecodeError:
                    pass
            messages.append(item)
        elif msg.role == "tool":
            messages.append(
                {
                    "role": "tool",
                    "tool_call_id": msg.tool_call_id or "",
                    "content": msg.content or "",
                }
            )

    return messages


async def _run_pipeline(
    contour_id: str,
    queue: asyncio.Queue,
) -> None:
    """Main LLM loop — runs in a background task, writes SSE items to queue.

    Writes all messages and tool-results to the DB regardless of whether the
    client stays connected (mirrors the search-assistant pattern).
    """
    async with async_session() as db:
        # Reload contour (fresh session)
        contour_res = await db.execute(
            select(Contour).where(Contour.id == contour_id)
        )
        contour = contour_res.scalar_one_or_none()
        if contour is None:
            await queue.put(
                {
                    "type": "error",
                    "data": {"message": "Contour disappeared", "recoverable": False},
                }
            )
            await queue.put({"type": "__end__"})
            return

        try:
            llm_messages = await _build_llm_messages(db, contour, "")

            full_text = ""

            for round_idx in range(MAX_TOOL_ROUNDS):
                round_text = ""
                round_tool_calls: list[dict[str, Any]] | None = None

                async for ev in llm.stream_chat(llm_messages, tools=llm.TOOLS):
                    ev_type = ev.get("type")
                    if ev_type == "text_delta":
                        delta = ev.get("delta", "")
                        round_text += delta
                        full_text += delta
                        await queue.put(
                            {"type": "message_delta", "data": {"delta": delta}}
                        )
                    elif ev_type == "tool_calls":
                        round_tool_calls = ev.get("tool_calls") or []
                        break
                    elif ev_type == "done":
                        break

                if round_tool_calls is None:
                    # Natural end — no tool calls in this round
                    break

                # Persist assistant turn with tool_calls
                assistant_msg = Message(
                    contour_id=contour.id,
                    role="assistant",
                    content=round_text,
                    tool_calls_json=json.dumps(round_tool_calls, ensure_ascii=False),
                )
                db.add(assistant_msg)
                await db.commit()
                await db.refresh(assistant_msg)

                # Add assistant turn to LLM message history for the next round
                llm_messages.append(
                    {
                        "role": "assistant",
                        "content": round_text if round_text else None,
                        "tool_calls": [
                            {
                                "id": tc["id"],
                                "type": "function",
                                "function": {
                                    "name": tc["name"],
                                    "arguments": json.dumps(
                                        tc.get("arguments", {}), ensure_ascii=False
                                    ),
                                },
                            }
                            for tc in round_tool_calls
                        ],
                    }
                )

                # Execute each tool call
                for tc in round_tool_calls:
                    tc_id = tc.get("id") or ""
                    tc_name = tc.get("name") or ""
                    tc_args = tc.get("arguments") or {}

                    try:
                        args_preview = json.dumps(tc_args, ensure_ascii=False)[:200]
                    except Exception:
                        args_preview = ""

                    await queue.put(
                        {
                            "type": "tool_call_start",
                            "data": {
                                "id": tc_id,
                                "name": tc_name,
                                "arguments_preview": args_preview,
                            },
                        }
                    )

                    try:
                        result_json, sse_events = await execute_tool(
                            tc_name, tc_args, db, contour
                        )
                    except Exception as exc:
                        logger.exception("Tool %s failed", tc_name)
                        result_json = {"error": f"tool {tc_name} failed: {exc}"}
                        sse_events = []

                    # Fan out SSE events from the tool
                    for sse_ev in sse_events:
                        ev_copy = dict(sse_ev)
                        ev_kind = ev_copy.pop("type", None)
                        if not ev_kind:
                            continue
                        await queue.put({"type": ev_kind, "data": ev_copy})

                    await queue.put(
                        {
                            "type": "tool_call_end",
                            "data": {
                                "id": tc_id,
                                "name": tc_name,
                                "result": result_json,
                            },
                        }
                    )

                    # Persist tool result
                    tool_msg = Message(
                        contour_id=contour.id,
                        role="tool",
                        content=json.dumps(result_json, ensure_ascii=False),
                        tool_call_id=tc_id,
                    )
                    db.add(tool_msg)
                    await db.commit()

                    # Append tool response to LLM messages
                    llm_messages.append(
                        {
                            "role": "tool",
                            "tool_call_id": tc_id,
                            "content": json.dumps(result_json, ensure_ascii=False),
                        }
                    )

                # loop continues — next round lets the LLM react to tool results
            else:
                # Reached MAX_TOOL_ROUNDS without natural termination
                await queue.put(
                    {
                        "type": "error",
                        "data": {
                            "message": "max tool rounds exceeded",
                            "recoverable": False,
                        },
                    }
                )

            # Persist final assistant message if any text was produced in a
            # round that did NOT issue tool_calls (that round's text hasn't
            # been saved yet — only rounds with tool_calls were persisted).
            # Re-compute: the last round text is `round_text` if round_tool_calls is None.
            # We track via full_text, but we need the TAIL — text from the
            # terminating round only. Easier: save whatever hasn't been saved yet.
            # Since tool-round texts are already saved with tool_calls_json, we
            # only need to save the *final* round's text.
            if round_tool_calls is None and round_text.strip():
                final_msg = Message(
                    contour_id=contour.id,
                    role="assistant",
                    content=round_text,
                )
                db.add(final_msg)
                await db.commit()
                await db.refresh(final_msg)
                await queue.put(
                    {"type": "message_saved", "data": {"message_id": final_msg.id}}
                )

        except Exception as exc:
            logger.exception("LLM pipeline error for contour %s", contour_id)
            await queue.put(
                {
                    "type": "error",
                    "data": {"message": f"LLM error: {exc}", "recoverable": False},
                }
            )

        await queue.put({"type": "done", "data": {}})
        await queue.put({"type": "__end__"})


@router.post("/{contour_id}")
async def chat(
    contour_id: str,
    body: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Verify contour ownership
    res = await db.execute(select(Contour).where(Contour.id == contour_id))
    contour = res.scalar_one_or_none()
    if contour is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Contour not found"
        )
    if contour.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Forbidden"
        )

    # Save user message first
    user_msg = Message(
        contour_id=contour_id, role="user", content=body.message
    )
    db.add(user_msg)
    await db.commit()

    queue: asyncio.Queue = asyncio.Queue()
    # Background task uses its own session — see _run_pipeline.
    asyncio.create_task(_run_pipeline(contour_id, queue))

    async def event_generator():
        try:
            while True:
                try:
                    item = await asyncio.wait_for(
                        queue.get(), timeout=SSE_IDLE_TIMEOUT
                    )
                except asyncio.TimeoutError:
                    # Heartbeat to keep connection alive
                    yield {"event": "ping", "data": "{}"}
                    continue

                ev_type = item.get("type")
                if ev_type == "__end__":
                    break

                payload = dict(item.get("data") or {})
                # Embed type into payload for frontend convenience
                payload_with_type = {"type": ev_type, **payload}
                yield {
                    "event": ev_type,
                    "data": json.dumps(payload_with_type, ensure_ascii=False),
                }

                if ev_type == "done":
                    # Emit terminal done then wait for __end__ sentinel
                    continue
        except asyncio.CancelledError:
            logger.info(
                "SSE client disconnected for contour %s, LLM continues in background",
                contour_id,
            )
            raise

    return EventSourceResponse(event_generator())
