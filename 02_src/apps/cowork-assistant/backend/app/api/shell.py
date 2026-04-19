from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.api.domains import get_config
from app.services.config_loader import CoworkConfig
from app.services.os_shell import UnsafePathError, assert_path_allowed, open_folder

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/shell", tags=["shell"])


class OpenFolderRequest(BaseModel):
    path: str


@router.post("/open-folder")
def open_folder_endpoint(
    req: OpenFolderRequest,
    cfg: CoworkConfig = Depends(get_config),
) -> dict[str, bool]:
    try:
        resolved = assert_path_allowed(req.path, cfg)
    except UnsafePathError as e:
        raise HTTPException(status_code=400, detail=str(e))
    try:
        open_folder(resolved)
    except Exception as e:
        logger.exception("open_folder failed")
        raise HTTPException(status_code=500, detail=f"Failed to open folder: {e}")
    return {"ok": True}
