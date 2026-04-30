from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import Base, async_session, engine
from app.routers import auth as auth_router
from app.routers import chat as chat_router
from app.routers import contours as contours_router
from app.routers import export as export_router
from app.routers.auth import seed_users

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Ensure data directory exists
    data_dir = settings.data_dir_path
    data_dir.mkdir(parents=True, exist_ok=True)
    logger.info("data directory: %s", data_dir)

    # Create tables
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    # Seed default users
    async with async_session() as db:
        await seed_users(db)

    yield

    await engine.dispose()


app = FastAPI(
    title="OKR Assistant API",
    version="0.1.0",
    lifespan=lifespan,
)

# CORS — open dev frontends (Vite 5173, CRA/Docker 3000)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers (all already carry their own /api/... prefix)
app.include_router(auth_router.router)
app.include_router(contours_router.router)
app.include_router(chat_router.router)
app.include_router(export_router.router)


@app.get("/health", tags=["health"])
@app.get("/api/health", tags=["health"])
async def health() -> dict[str, bool]:
    return {"ok": True}
