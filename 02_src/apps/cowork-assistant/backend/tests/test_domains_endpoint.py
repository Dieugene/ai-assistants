from pathlib import Path

from fastapi.testclient import TestClient

from app.services.manifest import Domain, FolderChip


def test_healthz(client: TestClient, seed_registry):
    seed_registry()
    r = client.get("/healthz")
    assert r.status_code == 200
    assert r.json() == {"status": "ok"}


def test_list_domains_top_level_only(client: TestClient, seed_registry, tmp_path: Path):
    ws = tmp_path / "workspace"
    ws.mkdir(exist_ok=True)
    (ws / "group").mkdir(parents=True)
    (ws / "group" / "subA").mkdir(parents=True)
    (ws / "projB").mkdir(parents=True)

    seed_registry([
        Domain(id="global-assistant", kind="global", name="Global Assistant", order=10),
        Domain(id="group", kind="group", name="group", order=20,
               paths=[FolderChip(label=str(ws / "group"), path=str(ws / "group"), kind="code")]),
        Domain(id="subA", kind="project", name="subA", parent_id="group", order=10,
               paths=[FolderChip(label=str(ws / "group" / "subA"), path=str(ws / "group" / "subA"), kind="code")]),
        Domain(id="projB", kind="project", name="projB", order=30,
               paths=[FolderChip(label=str(ws / "projB"), path=str(ws / "projB"), kind="code")]),
    ])

    r = client.get("/api/domains")
    assert r.status_code == 200
    ids = [d["id"] for d in r.json()]
    assert ids == ["global-assistant", "group", "projB"]


def test_list_domains_populates_children(client: TestClient, seed_registry, tmp_path: Path):
    ws = tmp_path / "workspace"
    ws.mkdir(exist_ok=True)
    (ws / "group").mkdir(parents=True)
    (ws / "group" / "subA").mkdir(parents=True)

    seed_registry([
        Domain(id="group", kind="group", name="group", order=10,
               paths=[FolderChip(label=str(ws / "group"), path=str(ws / "group"), kind="code")]),
        Domain(id="subA", kind="project", name="subA", parent_id="group", order=10,
               paths=[FolderChip(label=str(ws / "group" / "subA"), path=str(ws / "group" / "subA"), kind="code")]),
    ])

    r = client.get("/api/domains")
    data = r.json()
    group = next(d for d in data if d["id"] == "group")
    assert len(group["children"]) == 1
    assert group["children"][0]["id"] == "subA"


def test_empty_registry(client: TestClient, seed_registry):
    seed_registry([])
    r = client.get("/api/domains")
    assert r.status_code == 200
    assert r.json() == []
