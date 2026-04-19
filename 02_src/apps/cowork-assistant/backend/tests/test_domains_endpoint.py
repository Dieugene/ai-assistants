from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_healthz():
    r = client.get("/healthz")
    assert r.status_code == 200
    assert r.json() == {"status": "ok"}


def test_list_domains_returns_array():
    r = client.get("/api/domains")
    assert r.status_code == 200
    data = r.json()
    assert isinstance(data, list)
    assert len(data) == 9


def test_list_domains_shape():
    r = client.get("/api/domains")
    data = r.json()
    ids = {d["id"] for d in data}
    assert "global-assistant" in ids
    assert "ai-assistants" in ids
    em = next(d for d in data if d["id"] == "economic-magazine")
    assert em["kind"] == "project"
    assert len(em["paths"]) == 2
    ai = next(d for d in data if d["id"] == "ai-assistants")
    assert len(ai["children"]) == 4
