from pathlib import Path

from fastapi.testclient import TestClient

from app.services.manifest import Domain, FolderChip


def test_open_folder_rejects_outside_workspace(client: TestClient, seed_registry):
    seed_registry([
        Domain(id="global-assistant", kind="global", name="Global Assistant", order=10),
    ])
    r = client.post("/api/shell/open-folder", json={"path": "C:\\Windows"})
    assert r.status_code == 400


def test_open_folder_rejects_nonexistent(client: TestClient, seed_registry, tmp_path: Path):
    seed_registry([
        Domain(id="global-assistant", kind="global", name="Global Assistant", order=10),
    ])
    bogus = tmp_path / "workspace" / "__nope_never_exists__"
    r = client.post("/api/shell/open-folder", json={"path": str(bogus)})
    assert r.status_code == 400
    assert "does not exist" in r.json()["detail"].lower()
