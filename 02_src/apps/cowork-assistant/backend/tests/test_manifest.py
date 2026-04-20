import json
from pathlib import Path

from app.services.manifest import Domain, read_manifest, write_manifest


def test_read_manifest_roundtrip(tmp_path: Path):
    p = tmp_path / "manifest.json"
    d = Domain(
        id="test",
        kind="project",
        name="test",
        continuity="x",
        parent_id=None,
        order=10,
    )
    write_manifest(p, d)
    loaded = read_manifest(p)
    assert loaded is not None
    assert loaded.id == "test"
    assert loaded.kind == "project"
    assert loaded.order == 10


def test_read_missing_returns_none(tmp_path: Path):
    assert read_manifest(tmp_path / "nope.json") is None


def test_read_malformed_returns_none(tmp_path: Path):
    p = tmp_path / "bad.json"
    p.write_text("not-json{", encoding="utf-8")
    assert read_manifest(p) is None


def test_write_is_atomic_no_tmp_left(tmp_path: Path):
    p = tmp_path / "m.json"
    d = Domain(id="a", kind="global", name="A")
    write_manifest(p, d)
    assert p.exists()
    assert not (p.parent / "m.json.tmp").exists()


def test_children_not_in_json(tmp_path: Path):
    p = tmp_path / "m.json"
    d = Domain(id="a", kind="group", name="A")
    write_manifest(p, d)
    raw = json.loads(p.read_text(encoding="utf-8"))
    assert "children" not in raw


def test_parent_id_optional(tmp_path: Path):
    p = tmp_path / "m.json"
    d = Domain(id="a", kind="project", name="A", parent_id=None)
    write_manifest(p, d)
    loaded = read_manifest(p)
    assert loaded is not None
    assert loaded.parent_id is None
