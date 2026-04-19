from __future__ import annotations

from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime configuration for the OKR assistant backend.

    Reads `.env` from the backend directory first, then falls back to the
    parent directory (`02_src/apps/okr-assistant/.env`) so the same file can
    be shared by backend, frontend tooling, and docker-compose.
    """

    model_config = SettingsConfigDict(
        env_file=[".env", "../.env"],
        env_file_encoding="utf-8",
        extra="ignore",
    )

    ZAI_API_KEY: str = ""
    JWT_SECRET: str = "change-me-in-production"
    DATABASE_URL: str = "sqlite+aiosqlite:///./data/okr_assistant.db"
    DATA_DIR: str = "./data"

    @property
    def async_database_url(self) -> str:
        """Ensure the database URL uses the aiosqlite driver."""
        url = self.DATABASE_URL
        if url.startswith("sqlite:///"):
            url = url.replace("sqlite:///", "sqlite+aiosqlite:///", 1)
        return url

    @property
    def data_dir_path(self) -> Path:
        return Path(self.DATA_DIR).resolve()


settings = Settings()
