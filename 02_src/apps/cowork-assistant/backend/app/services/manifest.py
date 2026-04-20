from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from pydantic import BaseModel, Field


class FolderChip(BaseModel):
    label: str
    path: str
    kind: str = "code"


class Deploy(BaseModel):
    label: str
    url: str


class SubDomain(BaseModel):
    """Shape exposed to frontend for children of a group-domain.
    NOT stored in JSON — computed by registry from parent_id links."""
    id: str
    name: str
    continuity: str = ""
    session: str | None = None
    branch: str | None = None
    paths: list[FolderChip] = Field(default_factory=list)
    github: str | None = None


class Domain(BaseModel):
    schema_version: int = 1
    id: str
    kind: str  # 'global' | 'group' | 'project' | 'sketch'
    name: str
    continuity: str = ""
    systemPrompt: str | None = None
    parent_id: str | None = None
    paths: list[FolderChip] = Field(default_factory=list)
    github: str | None = None
    deploys: list[Deploy] = Field(default_factory=list)
    sessions: list[str] = Field(default_factory=list)
    sessionShared: str | None = None
    stale: bool = False
    subtitle: str | None = None
    items: list[Any] = Field(default_factory=list)
    order: int = 0
    created_at: str | None = None
    created_via_skill: str | None = None
    # populated by registry at read-time, NOT persisted to JSON:
    children: list[SubDomain] = Field(default_factory=list)


def read_manifest(path: Path) -> Domain | None:
    """Read and validate a manifest file. Returns None on error (malformed or missing)."""
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
        return Domain.model_validate(raw)
    except Exception:
        return None


def write_manifest(path: Path, domain: Domain) -> None:
    """Write a manifest atomically. Creates parent dirs. Does NOT write `children` field."""
    path.parent.mkdir(parents=True, exist_ok=True)
    data = domain.model_dump(exclude={"children"})
    tmp = path.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(path)
