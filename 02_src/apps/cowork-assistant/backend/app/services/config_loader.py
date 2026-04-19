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
    id: str
    name: str
    continuity: str = ""
    session: str | None = None
    branch: str | None = None
    paths: list[FolderChip] = Field(default_factory=list)
    github: str | None = None


class CommItem(BaseModel):
    channel: str
    who: str
    gist: str
    match: str


class Domain(BaseModel):
    id: str
    kind: str  # 'global' | 'group' | 'project' | 'sketch'
    name: str
    continuity: str = ""
    systemPrompt: str | None = None
    paths: list[FolderChip] = Field(default_factory=list)
    github: str | None = None
    deploys: list[Deploy] = Field(default_factory=list)
    sessions: list[str] = Field(default_factory=list)
    sessionShared: str | None = None
    stale: bool = False
    children: list[SubDomain] = Field(default_factory=list)
    subtitle: str | None = None
    items: list[Any] = Field(default_factory=list)


class CoworkConfig(BaseModel):
    workspaces: list[str]
    domains: list[Domain]


def load_config(path: str | Path) -> CoworkConfig:
    """Load and validate cowork.config.json."""
    raw = json.loads(Path(path).read_text(encoding="utf-8"))
    return CoworkConfig.model_validate(raw)
