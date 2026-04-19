from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_chat_unknown_domain_404():
    r = client.post(
        "/api/chat/nonexistent",
        json={"messages": [{"role": "user", "text": "hi"}]},
    )
    assert r.status_code == 404


def test_chat_known_domain_streams():
    """Реальный z.ai. Проверяем, что хотя бы один event: text_delta пришёл."""
    with client.stream(
        "POST",
        "/api/chat/global-assistant",
        json={"messages": [{"role": "user", "text": "ответь одним словом: привет"}]},
    ) as r:
        assert r.status_code == 200
        body = ""
        for chunk in r.iter_text():
            body += chunk
            if "event: done" in body or "event: error" in body:
                break
        assert "event: text_delta" in body, f"No text_delta in: {body[:500]}"
