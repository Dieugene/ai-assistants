from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import AsyncGenerator

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from app.api.domains import get_config
from app.services.chat import stream_domain_chat
from app.services.config_loader import CoworkConfig, Domain
from app.services.dialogues import append_message, read_history, resolve_dialogue_path
from app.settings import settings

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/chat", tags=["chat"])


class ChatMessage(BaseModel):
    role: str  # 'user' | 'assistant'
    text: str


class ChatRequest(BaseModel):
    messages: list[ChatMessage]


def find_domain(domain_id: str, cfg: CoworkConfig) -> Domain:
    for d in cfg.domains:
        if d.id == domain_id:
            return d
    raise HTTPException(status_code=404, detail=f"Domain '{domain_id}' not found")


def dialogue_path_for(domain: Domain) -> Path:
    return resolve_dialogue_path(domain, Path(settings.APP_DATA_DIR))


async def sse_stream(
    domain: Domain,
    messages: list[ChatMessage],
    dlg_path: Path,
) -> AsyncGenerator[bytes, None]:
    # 1) persist the latest user message before streaming starts
    last_user = next((m for m in reversed(messages) if m.role == "user"), None)
    if last_user:
        try:
            append_message(dlg_path, domain.id, "user", last_user.text)
        except Exception:
            logger.exception("failed to persist user message for domain %s", domain.id)

    user_messages = [{"role": m.role, "content": m.text} for m in messages]
    accumulated = ""
    error_message: str | None = None
    try:
        async for chunk in stream_domain_chat(domain, user_messages):
            event_type = chunk.pop("type")
            if event_type == "text_delta":
                accumulated += chunk.get("content", "")
            elif event_type == "error":
                error_message = chunk.get("message") or "unknown error"
            payload = json.dumps(chunk, ensure_ascii=False)
            yield f"event: {event_type}\ndata: {payload}\n\n".encode("utf-8")
    finally:
        # 2) persist assistant message on any exit (done, error, client-disconnect)
        final_text = accumulated
        if error_message:
            prefix = (accumulated + "\n\n") if accumulated else ""
            final_text = f"{prefix}⚠️ {error_message}"
        if final_text:
            try:
                append_message(dlg_path, domain.id, "assistant", final_text)
            except Exception:
                logger.exception("failed to persist assistant message for domain %s", domain.id)


@router.post("/{domain_id}")
async def chat(
    domain_id: str,
    req: ChatRequest,
    cfg: CoworkConfig = Depends(get_config),
):
    domain = find_domain(domain_id, cfg)
    dlg_path = dialogue_path_for(domain)
    return StreamingResponse(
        sse_stream(domain, req.messages, dlg_path),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.get("/{domain_id}/history")
def chat_history(
    domain_id: str,
    cfg: CoworkConfig = Depends(get_config),
) -> list[dict]:
    domain = find_domain(domain_id, cfg)
    return read_history(dialogue_path_for(domain))
