from pathlib import Path

from fastapi.testclient import TestClient

from app.services.manifest import Domain, FolderChip


def test_healthz(client: TestClient, seed_registry):
    seed_registry()
    r = client.get("/healthz")
    assert r.status_code == 200
    assert r.json() == {"status": "ok"}


def test_list_domains_returns_flat_all_levels(client: TestClient, seed_registry, tmp_path: Path):
    """API возвращает плоский список ВСЕХ доменов (включая sub-доменов и grand-children).
    Frontend строит дерево по parent_id."""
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
    data = r.json()
    ids = sorted(d["id"] for d in data)
    assert ids == ["global-assistant", "group", "projB", "subA"]
    by_id = {d["id"]: d for d in data}
    assert by_id["subA"]["parent_id"] == "group"
    assert by_id["group"]["parent_id"] is None


def test_list_domains_subdomain_carries_parent_id(client: TestClient, seed_registry, tmp_path: Path):
    """Sub-домен в response имеет правильный parent_id, и появляется как отдельный
    элемент верхнего уровня списка (не вложенный в children парента)."""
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
    sub = next(d for d in data if d["id"] == "subA")
    assert sub["parent_id"] == "group"


def test_empty_registry(client: TestClient, seed_registry):
    seed_registry([])
    r = client.get("/api/domains")
    assert r.status_code == 200
    assert r.json() == []


def test_delete_config_only_domain(client, seed_registry):
    seed_registry([
        Domain(id="doomed", kind="global", name="doomed", order=10),
    ])
    # sanity: exists before
    r = client.get("/api/domains")
    assert any(d["id"] == "doomed" for d in r.json())
    # delete
    r = client.delete("/api/domains/doomed")
    assert r.status_code == 200
    assert r.json() == {"ok": True}
    # now gone
    r = client.get("/api/domains")
    assert not any(d["id"] == "doomed" for d in r.json())


def test_delete_nonexistent_404(client, seed_registry):
    seed_registry([
        Domain(id="global-assistant", kind="global", name="Global Assistant", order=10),
    ])
    r = client.delete("/api/domains/nope")
    assert r.status_code == 404


def test_delete_folder_attached_keeps_user_content(client, seed_registry, tmp_path: Path):
    """CRITICAL safety test: deleting a domain removes ONLY the manifest, never anything
    else inside the primary folder. The user's files are sacred."""
    ws = tmp_path / "workspace"
    ws.mkdir(exist_ok=True)
    proj = ws / "proj"
    proj.mkdir()
    # simulate real user content inside the project folder
    (proj / "README.md").write_text("critical user content", encoding="utf-8")
    (proj / "src").mkdir()
    (proj / "src" / "main.py").write_text("print('hello')", encoding="utf-8")

    seed_registry([
        Domain(id="proj", kind="project", name="proj", order=10,
               paths=[FolderChip(label=str(proj), path=str(proj), kind="code")]),
    ])

    # act: delete the domain
    r = client.delete("/api/domains/proj")
    assert r.status_code == 200

    # assert: manifest gone, but USER CONTENT UNTOUCHED
    assert not (proj / ".cowork" / "manifest.json").exists()
    assert (proj / "README.md").read_text(encoding="utf-8") == "critical user content"
    assert (proj / "src" / "main.py").read_text(encoding="utf-8") == "print('hello')"
    # the project folder itself must still be there
    assert proj.exists() and proj.is_dir()
    # the src subfolder still there
    assert (proj / "src").exists() and (proj / "src").is_dir()
