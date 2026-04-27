from pathlib import Path

from app.services.manifest import Domain, FolderChip, write_manifest
from app.services.registry import list_domains


def _write(path: Path, **kwargs) -> None:
    d = Domain(**kwargs)
    write_manifest(path, d)


def test_empty_sources_returns_empty(tmp_path: Path):
    appdata = tmp_path / "appdata"
    ws = tmp_path / "workspace"
    ws.mkdir()
    assert list_domains(appdata, [str(ws)]) == []


def test_config_only_domain_found(tmp_path: Path):
    appdata = tmp_path / "appdata"
    _write(
        appdata / "domains" / "global-assistant" / "manifest.json",
        id="global-assistant",
        kind="global",
        name="Global Assistant",
        order=10,
    )
    result = list_domains(appdata, [])
    assert len(result) == 1
    assert result[0].id == "global-assistant"


def test_folder_attached_domain_found(tmp_path: Path):
    ws = tmp_path / "workspace"
    (ws / "proj").mkdir(parents=True)
    _write(
        ws / "proj" / ".cowork" / "manifest.json",
        id="proj",
        kind="project",
        name="proj",
        order=20,
    )
    result = list_domains(tmp_path / "appdata", [str(ws)])
    assert len(result) == 1
    assert result[0].id == "proj"


def test_ordering_respects_order_field(tmp_path: Path):
    appdata = tmp_path / "appdata"
    _write(appdata / "domains" / "b" / "manifest.json", id="b", kind="sketch", name="B", order=20)
    _write(appdata / "domains" / "a" / "manifest.json", id="a", kind="global", name="A", order=10)
    _write(appdata / "domains" / "c" / "manifest.json", id="c", kind="project", name="C", order=30)
    result = list_domains(appdata, [])
    assert [d.id for d in result] == ["a", "b", "c"]


def test_parent_id_returned_flat(tmp_path: Path):
    """list_domains returns FLAT list — все домены отдельно, parent_id связывает.
    Frontend сам строит tree по parent_id (произвольная глубина)."""
    ws = tmp_path / "workspace"
    (ws / "group").mkdir(parents=True)
    (ws / "group" / "sub1").mkdir(parents=True)
    _write(
        ws / "group" / ".cowork" / "manifest.json",
        id="group",
        kind="group",
        name="group",
        order=10,
    )
    _write(
        ws / "group" / "sub1" / ".cowork" / "manifest.json",
        id="sub1",
        kind="project",
        name="sub1",
        parent_id="group",
        order=10,
        paths=[FolderChip(label=str(ws / "group" / "sub1"), path=str(ws / "group" / "sub1"), kind="code")],
    )
    result = list_domains(tmp_path / "appdata", [str(ws)])
    assert len(result) == 2
    by_id = {d.id: d for d in result}
    assert by_id["group"].parent_id is None
    assert by_id["sub1"].parent_id == "group"


def test_missing_workspace_root_tolerated(tmp_path: Path):
    result = list_domains(tmp_path / "appdata", [str(tmp_path / "nope")])
    assert result == []


def test_malformed_manifest_skipped(tmp_path: Path):
    appdata = tmp_path / "appdata"
    bad_dir = appdata / "domains" / "broken"
    bad_dir.mkdir(parents=True)
    (bad_dir / "manifest.json").write_text("not-json{", encoding="utf-8")
    good_dir = appdata / "domains" / "good"
    _write(good_dir / "manifest.json", id="good", kind="global", name="Good", order=10)
    result = list_domains(appdata, [])
    assert [d.id for d in result] == ["good"]
