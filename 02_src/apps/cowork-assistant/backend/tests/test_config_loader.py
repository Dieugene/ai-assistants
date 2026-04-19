from pathlib import Path

from app.services.config_loader import CoworkConfig, load_config

_BACKEND_DIR = Path(__file__).resolve().parent.parent
_CONFIG = _BACKEND_DIR / "cowork.config.json"


def test_config_loads():
    cfg = load_config(_CONFIG)
    assert isinstance(cfg, CoworkConfig)
    assert len(cfg.domains) >= 7
    assert cfg.workspaces == ["D:\\_workspace"]


def test_global_assistant_present():
    cfg = load_config(_CONFIG)
    ids = [d.id for d in cfg.domains]
    assert "global-assistant" in ids


def test_ai_assistants_has_children():
    cfg = load_config(_CONFIG)
    ai = next(d for d in cfg.domains if d.id == "ai-assistants")
    assert ai.kind == "group"
    assert len(ai.children) >= 3
    assert all(ch.id for ch in ai.children)


def test_project_has_system_prompt():
    cfg = load_config(_CONFIG)
    em = next(d for d in cfg.domains if d.id == "economic-magazine")
    assert em.systemPrompt
    assert "economic-magazine" in em.systemPrompt.lower()


def test_sketch_items_parsed():
    cfg = load_config(_CONFIG)
    comm = next(d for d in cfg.domains if d.id == "communications")
    assert comm.kind == "sketch"
    assert len(comm.items) == 2
