from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from app.database import get_db
from app.models import User
from app.schemas import LoginRequest, LoginResponse, UserOut

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/auth", tags=["auth"])


# ---------- Seed data ----------

SEED_USERS: list[dict[str, str]] = [
    {"username": "owner1", "password": "okr123", "display_name": "Елена Иванова"},
    {"username": "owner2", "password": "okr123", "display_name": "Дмитрий Петров"},
    {"username": "admin", "password": "admin123", "display_name": "Админ"},
]


async def seed_users(db: AsyncSession) -> None:
    """Create predefined users if they don't already exist."""
    created = 0
    existing = 0
    for data in SEED_USERS:
        result = await db.execute(select(User).where(User.username == data["username"]))
        if result.scalar_one_or_none() is None:
            user = User(
                username=data["username"],
                password_hash=hash_password(data["password"]),
                display_name=data["display_name"],
            )
            db.add(user)
            created += 1
        else:
            existing += 1
    await db.commit()
    logger.info("seeded %d users (%d already existed, total %d)", created, existing, len(SEED_USERS))


# ---------- Endpoints ----------


@router.post("/login", response_model=LoginResponse)
async def login(body: LoginRequest, db: AsyncSession = Depends(get_db)) -> LoginResponse:
    result = await db.execute(select(User).where(User.username == body.username))
    user = result.scalar_one_or_none()

    if user is None or not verify_password(body.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password",
        )

    token = create_access_token(user.id)
    return LoginResponse(
        token=token,
        user=UserOut.model_validate(user),
    )


@router.get("/me", response_model=UserOut)
async def me(current_user: User = Depends(get_current_user)) -> UserOut:
    return UserOut.model_validate(current_user)
