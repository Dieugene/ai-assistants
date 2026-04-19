from __future__ import annotations

import json
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import case, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_current_user
from app.database import get_db
from app.models import Artifact, Contour, Message, User
from app.schemas import (
    ArtifactOut,
    ArtifactPatch,
    ContourCreate,
    ContourDetailOut,
    ContourOut,
    ContourSummary,
    ContourUpdate,
    MessageOut,
)

router = APIRouter(prefix="/api/contours", tags=["contours"])


async def _get_owned_contour(
    contour_id: str, current_user: User, db: AsyncSession
) -> Contour:
    """Load a contour and assert that the current user owns it."""
    result = await db.execute(select(Contour).where(Contour.id == contour_id))
    contour = result.scalar_one_or_none()
    if contour is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Contour not found")
    if contour.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Forbidden")
    return contour


@router.get("", response_model=list[ContourSummary])
async def list_contours(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[ContourSummary]:
    """List user's contours with aggregated artifact counts via a single query."""
    objectives_count = func.sum(
        case((Artifact.kind == "objective", 1), else_=0)
    ).label("objectives_count")
    key_results_count = func.sum(
        case((Artifact.kind == "key_result", 1), else_=0)
    ).label("key_results_count")

    stmt = (
        select(
            Contour.id,
            Contour.title,
            Contour.level,
            Contour.horizon,
            Contour.phase,
            Contour.status,
            Contour.updated_at,
            objectives_count,
            key_results_count,
        )
        .outerjoin(Artifact, Artifact.contour_id == Contour.id)
        .where(Contour.user_id == current_user.id)
        .group_by(Contour.id)
        .order_by(Contour.updated_at.desc())
    )
    result = await db.execute(stmt)
    rows = result.all()
    return [
        ContourSummary(
            id=row.id,
            title=row.title,
            level=row.level,
            horizon=row.horizon,
            phase=row.phase,
            status=row.status,
            updated_at=row.updated_at,
            objectives_count=int(row.objectives_count or 0),
            key_results_count=int(row.key_results_count or 0),
        )
        for row in rows
    ]


@router.post("", response_model=ContourOut, status_code=status.HTTP_201_CREATED)
async def create_contour(
    body: ContourCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ContourOut:
    contour = Contour(
        user_id=current_user.id,
        level=body.level,
        horizon=body.horizon,
        title=body.title,
    )
    db.add(contour)
    await db.commit()
    await db.refresh(contour)
    return ContourOut.model_validate(contour)


@router.get("/{contour_id}", response_model=ContourDetailOut)
async def get_contour(
    contour_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ContourDetailOut:
    contour = await _get_owned_contour(contour_id, current_user, db)

    art_result = await db.execute(
        select(Artifact)
        .where(Artifact.contour_id == contour_id)
        .order_by(Artifact.position, Artifact.created_at)
    )
    artifacts = [ArtifactOut.model_validate(a) for a in art_result.scalars().all()]

    msg_result = await db.execute(
        select(Message).where(Message.contour_id == contour_id).order_by(Message.created_at)
    )
    messages = [MessageOut.model_validate(m) for m in msg_result.scalars().all()]

    return ContourDetailOut(
        contour=ContourOut.model_validate(contour),
        artifacts=artifacts,
        messages=messages,
    )


@router.patch("/{contour_id}", response_model=ContourOut)
async def update_contour(
    contour_id: str,
    body: ContourUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ContourOut:
    contour = await _get_owned_contour(contour_id, current_user, db)

    if body.title is not None:
        contour.title = body.title
    if body.status is not None:
        contour.status = body.status

    await db.commit()
    await db.refresh(contour)
    return ContourOut.model_validate(contour)


@router.delete("/{contour_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_contour(
    contour_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Response:
    contour = await _get_owned_contour(contour_id, current_user, db)
    await db.delete(contour)
    await db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{contour_id}/artifacts", response_model=list[ArtifactOut])
async def list_artifacts(
    contour_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[ArtifactOut]:
    await _get_owned_contour(contour_id, current_user, db)
    result = await db.execute(
        select(Artifact)
        .where(Artifact.contour_id == contour_id)
        .order_by(Artifact.position, Artifact.created_at)
    )
    return [ArtifactOut.model_validate(a) for a in result.scalars().all()]


def _format_value(v):
    if isinstance(v, (list, dict)):
        try:
            return json.dumps(v, ensure_ascii=False)
        except Exception:
            return str(v)
    return str(v)


@router.patch(
    "/{contour_id}/artifacts/{artifact_id}",
    response_model=ArtifactOut,
)
async def patch_artifact(
    contour_id: str,
    artifact_id: str,
    body: ArtifactPatch,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ArtifactOut:
    """Inline-edit hook: shallow-merges `body.data_json` into the artifact's
    stored data_json and writes a system-level Message recording the diff so
    the LLM sees the edit on the next turn.
    """
    await _get_owned_contour(contour_id, current_user, db)

    res = await db.execute(
        select(Artifact).where(
            Artifact.id == artifact_id, Artifact.contour_id == contour_id
        )
    )
    artifact = res.scalar_one_or_none()
    if artifact is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Artifact not found"
        )

    incoming = body.data_json or {}
    if not isinstance(incoming, dict):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="data_json must be an object",
        )

    try:
        current = json.loads(artifact.data_json) if artifact.data_json else {}
    except json.JSONDecodeError:
        current = {}
    if not isinstance(current, dict):
        current = {}

    changes: list[str] = []
    for key, new_val in incoming.items():
        old_val = current.get(key)
        if old_val != new_val:
            changes.append(
                f"{key}: {_format_value(old_val)} → {_format_value(new_val)}"
            )
        current[key] = new_val

    artifact.data_json = json.dumps(current, ensure_ascii=False)
    artifact.updated_at = datetime.utcnow()

    # System message — LLM echo on next turn. Short, no nested JSON.
    if changes:
        changes_text = "; ".join(changes)
    else:
        changes_text = "no effective changes"
    content = (
        f"Пользователь {current_user.username} вручную изменил "
        f"{artifact.kind} {artifact.id}: {changes_text}"
    )
    meta = {
        "inline_edit": True,
        "artifact_id": artifact.id,
        "kind": artifact.kind,
        "user_id": current_user.id,
        "changed_fields": list(incoming.keys()),
    }
    db.add(
        Message(
            contour_id=contour_id,
            role="system",
            content=content,
            metadata_json=json.dumps(meta, ensure_ascii=False),
        )
    )

    await db.commit()
    await db.refresh(artifact)
    return ArtifactOut.model_validate(artifact)
