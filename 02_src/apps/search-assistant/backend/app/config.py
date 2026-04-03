from __future__ import annotations

from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

# .env lives one level above backend/
_ENV_FILE = Path(__file__).resolve().parent.parent.parent / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(_ENV_FILE),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    ZAI_API_KEY: str = ""
    PARALLEL_API_KEY: str = ""
    JWT_SECRET: str = "change-me-in-production"
    DATABASE_URL: str = "sqlite+aiosqlite:///./data/search_assistant.db"

    @property
    def async_database_url(self) -> str:
        """Ensure the database URL uses aiosqlite driver."""
        url = self.DATABASE_URL
        if url.startswith("sqlite:///"):
            url = url.replace("sqlite:///", "sqlite+aiosqlite:///", 1)
        return url


settings = Settings()
