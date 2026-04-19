from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_open_folder_rejects_outside_workspace():
    r = client.post("/api/shell/open-folder", json={"path": "C:\\Windows"})
    assert r.status_code == 400
    detail = r.json()["detail"].lower()
    assert "outside" in detail or "does not" in detail


def test_open_folder_rejects_nonexistent():
    r = client.post("/api/shell/open-folder", json={"path": "D:\\_workspace\\__nope_never_exists__"})
    assert r.status_code == 400
    assert "does not exist" in r.json()["detail"].lower()
