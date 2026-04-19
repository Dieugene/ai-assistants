from pathlib import Path

from app.services.config_loader import Domain, FolderChip
from app.services.dialogues import append_message, read_history, resolve_dialogue_path


def make_domain_with_paths(id_: str, path: str) -> Domain:
    return Domain(id=id_, kind="project", name=id_, paths=[FolderChip(label=path, path=path, kind="code")])


def make_domain_no_paths(id_: str) -> Domain:
    return Domain(id=id_, kind="global", name=id_)


def test_resolve_with_paths(tmp_path: Path):
    d = make_domain_with_paths("economic-magazine", str(tmp_path))
    result = resolve_dialogue_path(d, tmp_path / "appdata")
    assert result == tmp_path / ".cowork" / "dialogues" / "economic-magazine.md"


def test_resolve_without_paths(tmp_path: Path):
    d = make_domain_no_paths("global-assistant")
    result = resolve_dialogue_path(d, tmp_path)
    assert result == tmp_path / "dialogues" / "global-assistant.md"


def test_read_missing_returns_empty(tmp_path: Path):
    assert read_history(tmp_path / "nope.md") == []


def test_append_then_read_one(tmp_path: Path):
    p = tmp_path / "dlg.md"
    append_message(p, "test-domain", "user", "привет")
    msgs = read_history(p)
    assert len(msgs) == 1
    assert msgs[0]["role"] == "user"
    assert msgs[0]["text"] == "привет"
    assert msgs[0]["ts"] is not None and msgs[0]["ts"] > 0


def test_append_two_messages_preserves_order(tmp_path: Path):
    p = tmp_path / "dlg.md"
    append_message(p, "test-domain", "user", "вопрос")
    append_message(p, "test-domain", "assistant", "ответ")
    msgs = read_history(p)
    assert [m["role"] for m in msgs] == ["user", "assistant"]
    assert [m["text"] for m in msgs] == ["вопрос", "ответ"]


def test_multiline_text_preserved(tmp_path: Path):
    p = tmp_path / "dlg.md"
    text = "строка один\nстрока два\n\nстрока четыре"
    append_message(p, "test-domain", "assistant", text)
    msgs = read_history(p)
    assert len(msgs) == 1
    assert msgs[0]["text"] == text


def test_frontmatter_written_on_first_append(tmp_path: Path):
    p = tmp_path / "dlg.md"
    append_message(p, "my-domain", "user", "hi")
    content = p.read_text(encoding="utf-8")
    assert content.startswith("---\n")
    assert "domain_id: my-domain" in content
    assert "schema_version: 1" in content


def test_frontmatter_not_duplicated_on_subsequent_appends(tmp_path: Path):
    p = tmp_path / "dlg.md"
    append_message(p, "x", "user", "a")
    append_message(p, "x", "assistant", "b")
    append_message(p, "x", "user", "c")
    content = p.read_text(encoding="utf-8")
    # frontmatter fence appears exactly twice (open + close)
    assert content.count("---\n") == 2
    msgs = read_history(p)
    assert [m["text"] for m in msgs] == ["a", "b", "c"]


def test_parent_dirs_created(tmp_path: Path):
    p = tmp_path / "deep" / "nested" / "dir" / "dlg.md"
    append_message(p, "x", "user", "hi")
    assert p.exists()


def test_file_with_only_frontmatter_returns_empty(tmp_path: Path):
    p = tmp_path / "dlg.md"
    p.write_text("---\ndomain_id: x\ncreated_at: 2026-04-19T22:00:00Z\nschema_version: 1\n---\n", encoding="utf-8")
    assert read_history(p) == []


def test_manual_edit_survives_round_trip(tmp_path: Path):
    p = tmp_path / "dlg.md"
    append_message(p, "x", "user", "original")
    # simulate user hand-editing the file
    content = p.read_text(encoding="utf-8")
    edited = content.replace("original", "edited by hand")
    p.write_text(edited, encoding="utf-8")
    msgs = read_history(p)
    assert msgs[0]["text"] == "edited by hand"
