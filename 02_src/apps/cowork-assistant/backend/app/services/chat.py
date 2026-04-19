from __future__ import annotations

from typing import AsyncGenerator

from app.services.config_loader import Domain
from app.services.llm import stream_chat


async def stream_domain_chat(
    domain: Domain,
    user_messages: list[dict],
) -> AsyncGenerator[dict, None]:
    """
    Build system prompt from domain + forward to z.ai stream.
    `user_messages` — полная история диалога с фронта (role: user|assistant).
    """
    system_prompt = domain.systemPrompt or f"Ты — ассистент домена {domain.name}."
    messages = [{"role": "system", "content": system_prompt}, *user_messages]
    async for chunk in stream_chat(messages):
        yield chunk
