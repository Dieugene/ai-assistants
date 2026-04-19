import pytest

from app.services.llm import stream_chat


@pytest.mark.asyncio
async def test_stream_chat_real_zai():
    """Boevoe: вызываем z.ai и ждём хотя бы один text_delta."""
    chunks: list[dict] = []
    async for c in stream_chat([
        {"role": "user", "content": "ответь одним словом: привет"},
    ]):
        chunks.append(c)
        if len(chunks) >= 50:
            break
    kinds = [c["type"] for c in chunks]
    assert "text_delta" in kinds, f"No text delta received: {chunks}"
    assert any(c["type"] == "done" or c["type"] == "error" for c in chunks)
