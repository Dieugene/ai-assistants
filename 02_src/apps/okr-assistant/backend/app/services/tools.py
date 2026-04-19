"""OKR tool-call dispatcher.

Единый вход `execute_tool(name, args, db, contour)` → `(result_json, sse_events)`.

* `result_json` — то, что кладётся обратно в LLM-историю как role="tool" content.
  Обычно `{"<artifact_kind>": <artifact_dict>}` или `{"ok": True, "phase": "..."}`
  для `set_phase`, или `{"error": "..."}` при некорректных аргументах.
* `sse_events` — список дикт'ов формата `{"type": <type>, ...payload}`,
  которые router-слой (`routers/chat.py`) транслирует клиенту.

Контракт SSE-событий на каждый handler (подробности — plan §3):
  - `_set_context`            → [`artifact_upsert`(context)]
  - `_upsert_objective`       → [`artifact_upsert`(objective)]
  - `_upsert_key_result`      → [`artifact_upsert`(key_result)]
  - `_upsert_initiative`      → [`artifact_upsert`(initiative)]
  - `_upsert_cadence`         → [`artifact_upsert`(cadence)]
  - `_delete_artifact`        → [`artifact_delete`(id), cascade artifact_delete-ов]
  - `_set_phase`              → [`phase_change`(phase)]
  - `_add_annotation`         → [`artifact_upsert`(annotation)]
"""

from __future__ import annotations

import json
import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Artifact, Contour

ToolResult = tuple[dict[str, Any], list[dict[str, Any]]]

_VALID_PHASES = {
    "context",
    "objectives",
    "key_results",
    "alignment",
    "cadence",
    "review",
}


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _artifact_to_dict(a: Artifact) -> dict[str, Any]:
    """Serialize an Artifact row to the dict shape used in SSE + tool results."""
    raw = a.data_json
    if isinstance(raw, str):
        data = json.loads(raw) if raw else {}
    else:
        data = raw or {}
    return {
        "id": a.id,
        "contour_id": a.contour_id,
        "kind": a.kind,
        "data_json": data,
        "parent_id": a.parent_id,
        "position": a.position,
        "created_at": a.created_at.isoformat() if a.created_at else None,
        "updated_at": a.updated_at.isoformat() if a.updated_at else None,
    }


def _dump(data: dict[str, Any]) -> str:
    return json.dumps(data, ensure_ascii=False)


def _load(raw: Any) -> dict[str, Any]:
    if isinstance(raw, dict):
        return dict(raw)
    if not raw:
        return {}
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        print(f"[tools] WARN: corrupt data_json in DB, falling back to empty dict: {raw!r}")
        return {}


async def _next_position(db: AsyncSession, contour_id: str, kind: str, parent_id: str | None) -> int:
    """Return max(position)+1 for siblings in the same contour/kind/parent scope."""
    stmt = select(Artifact).where(
        Artifact.contour_id == contour_id,
        Artifact.kind == kind,
        Artifact.parent_id.is_(None) if parent_id is None else Artifact.parent_id == parent_id,
    )
    res = await db.execute(stmt)
    rows = res.scalars().all()
    if not rows:
        return 0
    return max(a.position for a in rows) + 1


async def _find_artifact(db: AsyncSession, artifact_id: str, contour_id: str) -> Artifact | None:
    res = await db.execute(
        select(Artifact).where(
            Artifact.id == artifact_id, Artifact.contour_id == contour_id
        )
    )
    return res.scalar_one_or_none()


async def _find_singleton(db: AsyncSession, contour_id: str, kind: str) -> Artifact | None:
    res = await db.execute(
        select(Artifact).where(
            Artifact.contour_id == contour_id, Artifact.kind == kind
        )
    )
    return res.scalars().first()


# ---------------------------------------------------------------------------
# Dispatcher
# ---------------------------------------------------------------------------


async def execute_tool(
    name: str,
    args: dict[str, Any],
    db: AsyncSession,
    contour: Contour,
) -> ToolResult:
    """Диспатчит вызов tool'а по имени.

    Неизвестный tool возвращает `({"error": ...}, [])` — не бросает, чтобы
    LLM-цикл мог корректно показать ошибку и продолжить.
    """
    handlers = {
        "set_context": _set_context,
        "upsert_objective": _upsert_objective,
        "upsert_key_result": _upsert_key_result,
        "upsert_initiative": _upsert_initiative,
        "upsert_cadence": _upsert_cadence,
        "upsert_checkpoint": _upsert_checkpoint,
        "delete_artifact": _delete_artifact,
        "set_phase": _set_phase,
        "add_annotation": _add_annotation,
    }
    handler = handlers.get(name)
    if handler is None:
        return ({"error": f"unknown tool: {name}"}, [])
    return await handler(args, db, contour)


# ---------------------------------------------------------------------------
# Handlers
# ---------------------------------------------------------------------------


async def _set_context(
    args: dict[str, Any],
    db: AsyncSession,
    contour: Contour,
) -> ToolResult:
    if not args:
        return ({"error": "set_context требует хотя бы одно поле"}, [])

    # Filter args to only known context fields
    allowed = {"mission", "priorities", "constraints", "stakeholders"}
    incoming = {k: v for k, v in args.items() if k in allowed}
    if not incoming:
        return ({"error": "set_context требует хотя бы одно поле"}, [])

    artifact = await _find_singleton(db, contour.id, "context")
    if artifact is None:
        data = {
            "mission": "",
            "priorities": [],
            "constraints": [],
            "stakeholders": [],
        }
        data.update(incoming)
        artifact = Artifact(
            id=str(uuid.uuid4()),
            contour_id=contour.id,
            kind="context",
            data_json=_dump(data),
            parent_id=None,
            position=0,
        )
        db.add(artifact)
    else:
        data = _load(artifact.data_json)
        data.update(incoming)
        artifact.data_json = _dump(data)

    contour.updated_at = datetime.utcnow()
    await db.commit()
    await db.refresh(artifact)

    art_dict = _artifact_to_dict(artifact)
    return (
        {"context": art_dict},
        [{"type": "artifact_upsert", "artifact": art_dict}],
    )


async def _upsert_objective(
    args: dict[str, Any],
    db: AsyncSession,
    contour: Contour,
) -> ToolResult:
    allowed = {
        "title",
        "description",
        "rationale",
        "owner",
        "priority_link",
        "team",
        "status",
        "progress",
        "deadline",
    }
    incoming = {k: v for k, v in args.items() if k in allowed}

    obj_id = args.get("id")
    if obj_id:
        artifact = await _find_artifact(db, obj_id, contour.id)
        if artifact is None or artifact.kind != "objective":
            return ({"error": f"objective {obj_id} не найден в этом контуре"}, [])
        data = _load(artifact.data_json)
        data.update(incoming)
        artifact.data_json = _dump(data)
    else:
        position = await _next_position(db, contour.id, "objective", None)
        data = {
            "title": "",
            "description": "",
            "rationale": "",
            "owner": "",
            "priority_link": "",
            "team": "",
            "status": "progress",
            "progress": 0,
            "deadline": contour.horizon or "",
        }
        data.update(incoming)
        artifact = Artifact(
            id=str(uuid.uuid4()),
            contour_id=contour.id,
            kind="objective",
            data_json=_dump(data),
            parent_id=None,
            position=position,
        )
        db.add(artifact)

    contour.updated_at = datetime.utcnow()
    await db.commit()
    await db.refresh(artifact)

    art_dict = _artifact_to_dict(artifact)
    return (
        {"objective": art_dict},
        [{"type": "artifact_upsert", "artifact": art_dict}],
    )


async def _upsert_key_result(
    args: dict[str, Any],
    db: AsyncSession,
    contour: Contour,
) -> ToolResult:
    objective_id = args.get("objective_id")
    if not objective_id:
        return ({"error": "objective_id обязателен"}, [])

    parent = await _find_artifact(db, objective_id, contour.id)
    if parent is None or parent.kind != "objective":
        return (
            {"error": f"objective {objective_id} не найден в этом контуре"},
            [],
        )

    allowed = {
        "formulation",
        "metric_type",
        "baseline",
        "target",
        "unit",
        "owner",
        "data_source",
        "is_outcome",
        "status",
        "progress",
        "current",
        "deadline",
    }
    incoming = {k: v for k, v in args.items() if k in allowed}

    kr_id = args.get("id")
    if kr_id:
        artifact = await _find_artifact(db, kr_id, contour.id)
        if artifact is None or artifact.kind != "key_result":
            return ({"error": f"key_result {kr_id} не найден в этом контуре"}, [])
        if artifact.parent_id != objective_id:
            return (
                {"error": f"key_result {kr_id} не принадлежит objective {objective_id}"},
                [],
            )
        data = _load(artifact.data_json)
        data.update(incoming)
        artifact.data_json = _dump(data)
    else:
        position = await _next_position(db, contour.id, "key_result", objective_id)
        data: dict[str, Any] = {
            "formulation": "",
            "metric_type": "",
            "baseline": "",
            "target": "",
            "unit": "",
            "owner": "",
            "data_source": "",
            "is_outcome": True,
            "status": "progress",
            "progress": 0,
            "current": None,
            "deadline": contour.horizon or "",
        }
        data.update(incoming)
        # Ensure default for is_outcome if not set
        if "is_outcome" not in data:
            data["is_outcome"] = True
        artifact = Artifact(
            id=str(uuid.uuid4()),
            contour_id=contour.id,
            kind="key_result",
            data_json=_dump(data),
            parent_id=objective_id,
            position=position,
        )
        db.add(artifact)

    contour.updated_at = datetime.utcnow()
    await db.commit()
    await db.refresh(artifact)

    art_dict = _artifact_to_dict(artifact)
    return (
        {"key_result": art_dict},
        [{"type": "artifact_upsert", "artifact": art_dict}],
    )


async def _upsert_initiative(
    args: dict[str, Any],
    db: AsyncSession,
    contour: Contour,
) -> ToolResult:
    kr_id = args.get("key_result_id")
    if not kr_id:
        return ({"error": "key_result_id обязателен"}, [])

    parent = await _find_artifact(db, kr_id, contour.id)
    if parent is None or parent.kind != "key_result":
        return ({"error": f"key_result {kr_id} не найден в этом контуре"}, [])

    allowed = {"title", "description", "owner", "due"}
    incoming = {k: v for k, v in args.items() if k in allowed}

    init_id = args.get("id")
    if init_id:
        artifact = await _find_artifact(db, init_id, contour.id)
        if artifact is None or artifact.kind != "initiative":
            return ({"error": f"initiative {init_id} не найдена"}, [])
        if artifact.parent_id != kr_id:
            return (
                {"error": f"initiative {init_id} не принадлежит KR {kr_id}"},
                [],
            )
        data = _load(artifact.data_json)
        data.update(incoming)
        artifact.data_json = _dump(data)
    else:
        position = await _next_position(db, contour.id, "initiative", kr_id)
        data = {"title": "", "description": "", "owner": "", "due": ""}
        data.update(incoming)
        artifact = Artifact(
            id=str(uuid.uuid4()),
            contour_id=contour.id,
            kind="initiative",
            data_json=_dump(data),
            parent_id=kr_id,
            position=position,
        )
        db.add(artifact)

    contour.updated_at = datetime.utcnow()
    await db.commit()
    await db.refresh(artifact)

    art_dict = _artifact_to_dict(artifact)
    return (
        {"initiative": art_dict},
        [{"type": "artifact_upsert", "artifact": art_dict}],
    )


async def _upsert_cadence(
    args: dict[str, Any],
    db: AsyncSession,
    contour: Contour,
) -> ToolResult:
    required = ("frequency", "format", "participants", "escalation_criteria")
    missing = [k for k in required if k not in args]
    if missing:
        return (
            {"error": f"upsert_cadence требует поля: {', '.join(missing)}"},
            [],
        )

    incoming = {k: args[k] for k in required}

    artifact = await _find_singleton(db, contour.id, "cadence")
    if artifact is None:
        artifact = Artifact(
            id=str(uuid.uuid4()),
            contour_id=contour.id,
            kind="cadence",
            data_json=_dump(incoming),
            parent_id=None,
            position=0,
        )
        db.add(artifact)
    else:
        data = _load(artifact.data_json)
        data.update(incoming)
        artifact.data_json = _dump(data)

    contour.updated_at = datetime.utcnow()
    await db.commit()
    await db.refresh(artifact)

    art_dict = _artifact_to_dict(artifact)
    return (
        {"cadence": art_dict},
        [{"type": "artifact_upsert", "artifact": art_dict}],
    )


async def _upsert_checkpoint(
    args: dict[str, Any],
    db: AsyncSession,
    contour: Contour,
) -> ToolResult:
    """Create or update a checkpoint (collection under `kind="checkpoint"`).

    Not a singleton — multiple checkpoints per contour. `id` triggers update,
    absence triggers create. Parent_id stays None (top-level collection).
    """
    required = ("when", "what", "who", "format")
    cp_id = args.get("id")

    # On update only — required fields can be partial. On create — enforce all.
    if not cp_id:
        missing = [k for k in required if k not in args or args[k] in (None, "")]
        if missing:
            return (
                {"error": f"upsert_checkpoint требует поля: {', '.join(missing)}"},
                [],
            )

    allowed = {"when", "what", "who", "format"}
    incoming: dict[str, Any] = {}
    for k in allowed:
        if k in args:
            val = args[k]
            if k == "who":
                if isinstance(val, str):
                    val = [s.strip() for s in val.split(",") if s.strip()]
                if not isinstance(val, list):
                    val = [str(val)] if val is not None else []
            incoming[k] = val

    if cp_id:
        artifact = await _find_artifact(db, cp_id, contour.id)
        if artifact is None or artifact.kind != "checkpoint":
            return ({"error": f"checkpoint {cp_id} не найден в этом контуре"}, [])
        data = _load(artifact.data_json)
        data.update(incoming)
        artifact.data_json = _dump(data)
    else:
        position = await _next_position(db, contour.id, "checkpoint", None)
        data = {"when": "", "what": "", "who": [], "format": ""}
        data.update(incoming)
        artifact = Artifact(
            id=str(uuid.uuid4()),
            contour_id=contour.id,
            kind="checkpoint",
            data_json=_dump(data),
            parent_id=None,
            position=position,
        )
        db.add(artifact)

    contour.updated_at = datetime.utcnow()
    await db.commit()
    await db.refresh(artifact)

    art_dict = _artifact_to_dict(artifact)
    return (
        {"checkpoint": art_dict},
        [{"type": "artifact_upsert", "artifact": art_dict}],
    )


async def _delete_artifact(
    args: dict[str, Any],
    db: AsyncSession,
    contour: Contour,
) -> ToolResult:
    target_id = args.get("id")
    if not target_id:
        return ({"error": "id обязателен"}, [])

    artifact = await _find_artifact(db, target_id, contour.id)
    if artifact is None:
        return ({"error": f"артефакт {target_id} не найден"}, [])

    # Cascade: collect all descendants by walking parent_id tree manually.
    # (SQLite enforces FK with ON DELETE CASCADE in models.py, but we emit
    # explicit artifact_delete SSE events for each removed node.)
    to_delete_ids: list[str] = []
    stack = [artifact.id]
    while stack:
        current_id = stack.pop()
        to_delete_ids.append(current_id)
        children_res = await db.execute(
            select(Artifact).where(
                Artifact.parent_id == current_id,
                Artifact.contour_id == contour.id,
            )
        )
        for child in children_res.scalars().all():
            stack.append(child.id)

    # Load all rows to delete (preserve order: leaves first for safety).
    for aid in reversed(to_delete_ids):
        res = await db.execute(
            select(Artifact).where(Artifact.id == aid, Artifact.contour_id == contour.id)
        )
        row = res.scalar_one_or_none()
        if row is not None:
            await db.delete(row)

    contour.updated_at = datetime.utcnow()
    await db.commit()

    events = [{"type": "artifact_delete", "id": aid} for aid in to_delete_ids]
    return ({"ok": True, "deleted": to_delete_ids}, events)


async def _set_phase(
    args: dict[str, Any],
    db: AsyncSession,
    contour: Contour,
) -> ToolResult:
    phase = args.get("phase")
    if not phase or phase not in _VALID_PHASES:
        return (
            {"error": f"phase должен быть одним из: {sorted(_VALID_PHASES)}"},
            [],
        )

    contour.phase = phase
    contour.updated_at = datetime.utcnow()
    await db.commit()
    await db.refresh(contour)

    return (
        {"ok": True, "phase": phase},
        [{"type": "phase_change", "phase": phase}],
    )


async def _add_annotation(
    args: dict[str, Any],
    db: AsyncSession,
    contour: Contour,
) -> ToolResult:
    summary = args.get("summary")
    if not summary:
        return ({"error": "summary обязателен"}, [])

    related = args.get("related_artifact_ids") or []
    if not isinstance(related, list):
        related = []

    position = await _next_position(db, contour.id, "annotation", None)
    data = {"summary": summary, "related_artifact_ids": related}
    artifact = Artifact(
        id=str(uuid.uuid4()),
        contour_id=contour.id,
        kind="annotation",
        data_json=_dump(data),
        parent_id=None,
        position=position,
    )
    db.add(artifact)

    contour.updated_at = datetime.utcnow()
    await db.commit()
    await db.refresh(artifact)

    art_dict = _artifact_to_dict(artifact)
    return (
        {"annotation": art_dict},
        [{"type": "artifact_upsert", "artifact": art_dict}],
    )
