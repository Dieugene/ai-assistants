from fastapi.testclient import TestClient

from app.services.manifest import Domain


def test_chat_unknown_domain_404(client: TestClient, seed_registry):
    seed_registry([
        Domain(id="global-assistant", kind="global", name="Global Assistant",
               systemPrompt="Answer briefly.", order=10),
    ])
    r = client.post(
        "/api/chat/nonexistent",
        json={"messages": [{"role": "user", "text": "hi"}]},
    )
    assert r.status_code == 404


def test_chat_history_empty_for_unseen_domain(client: TestClient, seed_registry):
    seed_registry([
        Domain(id="global-assistant", kind="global", name="Global Assistant", order=10),
    ])
    r = client.get("/api/chat/global-assistant/history")
    assert r.status_code == 200
    assert r.json() == []


def test_chat_history_unknown_domain_404(client: TestClient, seed_registry):
    seed_registry([
        Domain(id="global-assistant", kind="global", name="Global Assistant", order=10),
    ])
    r = client.get("/api/chat/nonexistent/history")
    assert r.status_code == 404


def test_chat_known_domain_streams_and_persists(client: TestClient, seed_registry):
    seed_registry([
        Domain(id="global-assistant", kind="global", name="Global Assistant",
               systemPrompt="Answer briefly.", order=10),
    ])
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

    h = client.get("/api/chat/global-assistant/history")
    data = h.json()
    assert len(data) == 2
    assert data[0]["role"] == "user"
    assert data[1]["role"] == "assistant"
    assert len(data[1]["text"]) > 0
