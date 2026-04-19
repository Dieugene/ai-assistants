from __future__ import annotations

import re
from datetime import datetime, timezone
from pathlib import Path

from app.services.config_loader import Domain

_HEADER_RE = re.compile(r"^##\s+(user|assistant)\s+·\s+(\S+)\s*$")
_FRONTMATTER_FENCE = "---"


def _now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def resolve_dialogue_path(domain: Domain, app_data_dir: Path) -> Path:
    """Where the dialogue markdown for this domain lives."""
    if domain.paths:
        return Path(domain.paths[0].path) / ".cowork" / "dialogues" / f"{domain.id}.md"
    return app_data_dir / "dialogues" / f"{domain.id}.md"


def read_history(path: Path) -> list[dict]:
    """
    Read and parse a dialogue markdown file.
    Returns list of dicts {role, text, ts} where ts is unix ms if the header timestamp
    parses, else None.
    Missing or empty files → [].
    """
    if not path.exists():
        return []
    content = path.read_text(encoding="utf-8")
    if not content.strip():
        return []

    lines = content.split("\n")
    # skip frontmatter if present
    i = 0
    if lines and lines[0].strip() == _FRONTMATTER_FENCE:
        i = 1
        while i < len(lines) and lines[i].strip() != _FRONTMATTER_FENCE:
            i += 1
        i += 1  # skip closing fence

    messages: list[dict] = []
    current_role: str | None = None
    current_ts: str | None = None
    current_text: list[str] = []

    def flush():
        if current_role is None:
            return
        text = "\n".join(current_text).strip("\n")
        ts_ms = _iso_to_ms(current_ts) if current_ts else None
        messages.append({"role": current_role, "text": text, "ts": ts_ms})

    while i < len(lines):
        line = lines[i]
        m = _HEADER_RE.match(line)
        if m:
            flush()
            current_role = m.group(1)
            current_ts = m.group(2)
            current_text = []
        elif current_role is not None:
            current_text.append(line)
        i += 1
    flush()
    return messages


def _iso_to_ms(iso: str) -> int | None:
    try:
        dt = datetime.strptime(iso, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
        return int(dt.timestamp() * 1000)
    except (ValueError, TypeError):
        return None


def append_message(path: Path, domain_id: str, role: str, text: str) -> None:
    """
    Append a single message block to the dialogue file.
    Creates parent dirs and frontmatter on first write.
    """
    assert role in ("user", "assistant"), f"invalid role: {role}"
    path.parent.mkdir(parents=True, exist_ok=True)
    now = _now_iso()
    block = f"\n## {role} · {now}\n{text}\n"
    if not path.exists() or path.stat().st_size == 0:
        header = (
            f"{_FRONTMATTER_FENCE}\n"
            f"domain_id: {domain_id}\n"
            f"created_at: {now}\n"
            f"schema_version: 1\n"
            f"{_FRONTMATTER_FENCE}\n"
        )
        with path.open("w", encoding="utf-8") as f:
            f.write(header)
            f.write(block)
    else:
        with path.open("a", encoding="utf-8") as f:
            f.write(block)
