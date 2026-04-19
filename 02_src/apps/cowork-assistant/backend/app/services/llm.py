from __future__ import annotations

import logging
from typing import AsyncGenerator

from openai import AsyncOpenAI

from app.settings import settings

logger = logging.getLogger(__name__)

# z.ai OpenAI-compatible endpoint
client = AsyncOpenAI(
    api_key=settings.ZAI_API_KEY,
    base_url="https://api.z.ai/api/coding/paas/v4/",
)


async def stream_chat(messages: list[dict]) -> AsyncGenerator[dict, None]:
    """
    Stream chat completion from z.ai GLM.

    Yields dicts:
      {"type": "text_delta", "content": "chunk"}
      {"type": "done"}
      {"type": "error", "message": "..."}
    """
    target_model = settings.ZAI_MODEL
    fallback_model = settings.ZAI_MODEL_FALLBACK

    try:
        response = await client.chat.completions.create(
            model=target_model,
            messages=messages,
            stream=True,
            temperature=0.3,
        )
    except Exception as e:
        logger.warning("primary model %s failed: %s, falling back to %s", target_model, e, fallback_model)
        try:
            response = await client.chat.completions.create(
                model=fallback_model,
                messages=messages,
                stream=True,
                temperature=0.3,
            )
        except Exception as e2:
            yield {"type": "error", "message": f"LLM недоступен: {e2}"}
            return

    try:
        async for chunk in response:
            delta = chunk.choices[0].delta if chunk.choices else None
            if delta is None:
                continue
            if delta.content:
                yield {"type": "text_delta", "content": delta.content}
    except Exception as e:
        yield {"type": "error", "message": f"Стриминг прерван: {e}"}
        return

    yield {"type": "done"}
