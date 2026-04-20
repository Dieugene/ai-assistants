from __future__ import annotations

import logging

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.services.os_shell import UnsafePathError, assert_path_allowed, open_folder
from app.settings import settings

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/shell", tags=["shell"])


class OpenFolderRequest(BaseModel):
    path: str


@router.post("/open-folder")
def open_folder_endpoint(req: OpenFolderRequest) -> dict[str, bool]:
    try:
        resolved = assert_path_allowed(req.path, settings.WORKSPACE_ROOTS)
    except UnsafePathError as e:
        raise HTTPException(status_code=400, detail=str(e))
    try:
        open_folder(resolved)
    except Exception as e:
        logger.exception("open_folder failed")
        raise HTTPException(status_code=500, detail=f"Failed to open folder: {e}")
    return {"ok": True}
