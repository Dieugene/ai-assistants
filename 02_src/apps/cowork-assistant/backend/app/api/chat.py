from __future__ import annotations

import json
import logging
from typing import AsyncGenerator

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from app.api.domains import get_config
from app.services.chat import stream_domain_chat
from app.services.config_loader import CoworkConfig, Domain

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


async def sse_stream(domain: Domain, messages: list[ChatMessage]) -> AsyncGenerator[bytes, None]:
    user_messages = [{"role": m.role, "content": m.text} for m in messages]
    async for chunk in stream_domain_chat(domain, user_messages):
        event_type = chunk.pop("type")
        payload = json.dumps(chunk, ensure_ascii=False)
        yield f"event: {event_type}\ndata: {payload}\n\n".encode("utf-8")


@router.post("/{domain_id}")
async def chat(
    domain_id: str,
    req: ChatRequest,
    cfg: CoworkConfig = Depends(get_config),
):
    domain = find_domain(domain_id, cfg)
    return StreamingResponse(
        sse_stream(domain, req.messages),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
