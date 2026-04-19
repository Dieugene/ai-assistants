from __future__ import annotations

import json
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator


# ---------- Auth ----------


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    display_name: str


class LoginRequest(BaseModel):
    username: str
    password: str


class LoginResponse(BaseModel):
    token: str
    user: UserOut


# ---------- Contours ----------


class ContourCreate(BaseModel):
    level: str
    horizon: str
    title: str


class ContourUpdate(BaseModel):
    title: str | None = None
    status: str | None = None


class ContourOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: int
    level: str
    horizon: str
    title: str
    phase: str
    status: str
    created_at: datetime
    updated_at: datetime


class ContourSummary(BaseModel):
    """List-view item for `GET /api/contours` with aggregated counts."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    level: str
    horizon: str
    phase: str
    status: str
    updated_at: datetime
    objectives_count: int = 0
    key_results_count: int = 0


# ---------- Artifacts ----------


class ArtifactOut(BaseModel):
    """Artifact with `data_json` decoded into a dict for the API."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    kind: str
    data_json: dict[str, Any] = Field(default_factory=dict)
    parent_id: str | None = None
    position: int = 0
    created_at: datetime
    updated_at: datetime

    @field_validator("data_json", mode="before")
    @classmethod
    def _decode_data_json(cls, v: Any) -> Any:
        if isinstance(v, str):
            if not v:
                return {}
            return json.loads(v)
        return v


# ---------- Messages ----------


class MessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    role: str
    content: str
    tool_calls: list[dict[str, Any]] | None = Field(default=None, validation_alias="tool_calls_json")
    tool_call_id: str | None = None
    metadata: dict[str, Any] | None = Field(default=None, validation_alias="metadata_json")
    created_at: datetime

    @field_validator("tool_calls", mode="before")
    @classmethod
    def _decode_tool_calls(cls, v: Any) -> Any:
        if v is None or v == "":
            return None
        if isinstance(v, str):
            return json.loads(v)
        return v

    @field_validator("metadata", mode="before")
    @classmethod
    def _decode_metadata(cls, v: Any) -> Any:
        if v is None or v == "":
            return None
        if isinstance(v, str):
            return json.loads(v)
        return v


# ---------- Artifact patch ----------


class ArtifactPatch(BaseModel):
    """Partial update for an artifact's data_json.

    Only fields present in `data_json` are merged into the stored JSON
    (shallow-merge). Unrelated fields stay as-is.
    """

    data_json: dict[str, Any] = Field(default_factory=dict)


# ---------- Composite ----------


class ContourDetailOut(BaseModel):
    contour: ContourOut
    artifacts: list[ArtifactOut] = Field(default_factory=list)
    messages: list[MessageOut] = Field(default_factory=list)
