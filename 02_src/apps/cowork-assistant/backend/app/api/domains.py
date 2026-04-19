from __future__ import annotations

from fastapi import APIRouter, Depends

from app.services.config_loader import CoworkConfig, Domain, load_config
from app.settings import settings

router = APIRouter(prefix="/api", tags=["domains"])


def get_config() -> CoworkConfig:
    return load_config(settings.CONFIG_PATH)


@router.get("/domains", response_model=list[Domain])
def list_domains(cfg: CoworkConfig = Depends(get_config)) -> list[Domain]:
    return cfg.domains
