from __future__ import annotations

import os
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

_BACKEND_DIR = Path(__file__).resolve().parent.parent
_ENV_FILE = _BACKEND_DIR / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(_ENV_FILE),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    ZAI_API_KEY: str = ""
    ZAI_MODEL: str = "glm-5.1"
    ZAI_MODEL_FALLBACK: str = "glm-4.7"
    CONFIG_PATH: str = str(_BACKEND_DIR / "cowork.config.json")
    CORS_ORIGIN: str = "http://localhost:8743"
    APP_DATA_DIR: str = str(
        Path(os.environ.get("APPDATA", Path.home() / "AppData" / "Roaming")) / "cowork-assistant"
    )
    WORKSPACE_ROOTS: list[str] = ["D:\\_workspace"]


settings = Settings()
