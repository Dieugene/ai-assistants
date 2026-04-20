from __future__ import annotations

from pathlib import Path

from fastapi import APIRouter

from app.services.manifest import Domain
from app.services.registry import list_domains
from app.settings import settings

router = APIRouter(prefix="/api", tags=["domains"])


def get_domains() -> list[Domain]:
    return list_domains(Path(settings.APP_DATA_DIR), settings.WORKSPACE_ROOTS)


@router.get("/domains", response_model=list[Domain])
def list_domains_endpoint() -> list[Domain]:
    return get_domains()
