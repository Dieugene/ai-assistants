from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.settings import settings


@pytest.fixture(autouse=True)
def isolated_app_data(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """Redirect APP_DATA_DIR into a tmp location so real APPDATA stays clean."""
    monkeypatch.setattr(settings, "APP_DATA_DIR", str(tmp_path / "app-data"))
    yield


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)


def test_chat_unknown_domain_404(client: TestClient):
    r = client.post(
        "/api/chat/nonexistent",
        json={"messages": [{"role": "user", "text": "hi"}]},
    )
    assert r.status_code == 404


def test_chat_history_empty_for_unseen_domain(client: TestClient):
    r = client.get("/api/chat/global-assistant/history")
    assert r.status_code == 200
    assert r.json() == []


def test_chat_history_unknown_domain_404(client: TestClient):
    r = client.get("/api/chat/nonexistent/history")
    assert r.status_code == 404


def test_chat_known_domain_streams_and_persists(client: TestClient):
    """Реальный z.ai, но в изолированный tmp для истории."""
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

    # after the stream ends, history should have user + assistant
    h = client.get("/api/chat/global-assistant/history")
    assert h.status_code == 200
    data = h.json()
    assert len(data) == 2, f"expected 2 msgs, got {data}"
    assert data[0]["role"] == "user"
    assert data[0]["text"] == "ответь одним словом: привет"
    assert data[1]["role"] == "assistant"
    assert len(data[1]["text"]) > 0
