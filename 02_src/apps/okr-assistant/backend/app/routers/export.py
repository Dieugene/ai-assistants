from __future__ import annotations

import logging
import re
from datetime import datetime
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_current_user
from app.config import settings
from app.database import get_db
from app.models import Artifact, Contour, User
from app.services.excel_generator import build_xlsx

logger = logging.getLogger(__name__)

router = APIRouter(tags=["export"])

XLSX_MEDIA_TYPE = (
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
)


def _slugify(text: str) -> str:
    slug = re.sub(r"[^a-zA-Z0-9а-яА-Я_-]+", "_", text).strip("_")
    return slug or "okr"


@router.post("/api/contours/{contour_id}/export")
async def export_contour(
    contour_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    # Validate ownership
    c_res = await db.execute(select(Contour).where(Contour.id == contour_id))
    contour = c_res.scalar_one_or_none()
    if contour is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Contour not found"
        )
    if contour.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Forbidden"
        )

    # Load artifacts
    a_res = await db.execute(
        select(Artifact)
        .where(Artifact.contour_id == contour_id)
        .order_by(Artifact.position, Artifact.created_at)
    )
    artifacts = list(a_res.scalars().all())

    slug = _slugify(contour.title)
    ts = datetime.now().strftime("%Y%m%d_%H%M%S")
    filename = f"okr_{slug}_{ts}.xlsx"

    data_dir = settings.data_dir_path
    data_dir.mkdir(parents=True, exist_ok=True)
    path = data_dir / filename

    build_xlsx(contour, artifacts, path)
    logger.info("Export complete: %s (contour %s)", filename, contour_id)

    return {"file_id": filename, "filename": filename}


@router.get("/api/files/{file_id}")
async def download_file(
    file_id: str,
    current_user: User = Depends(get_current_user),
) -> FileResponse:
    # Guard against path traversal
    if "/" in file_id or "\\" in file_id or ".." in file_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid file id"
        )

    data_dir = settings.data_dir_path
    path: Path = data_dir / file_id
    try:
        path.resolve().relative_to(data_dir.resolve())
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid file id"
        )

    if not path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="File not found"
        )

    return FileResponse(
        str(path),
        filename=file_id,
        media_type=XLSX_MEDIA_TYPE,
    )
