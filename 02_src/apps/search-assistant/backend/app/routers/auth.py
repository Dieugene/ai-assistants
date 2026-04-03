from __future__ import annotations

from pydantic import BaseModel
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

router = APIRouter(prefix="/api/auth", tags=["auth"])

# ---------- Schemas ----------

class LoginRequest(BaseModel):
    username: str
    password: str


class UserOut(BaseModel):
    id: int
    username: str
    display_name: str

    class Config:
        from_attributes = True


class LoginResponse(BaseModel):
    token: str
    user: UserOut


# ---------- Seed data ----------

SEED_USERS: list[dict[str, str]] = [
    {"username": "analyst1", "password": "search123", "display_name": "Аналитик 1"},
    {"username": "analyst2", "password": "search123", "display_name": "Аналитик 2"},
    {"username": "admin", "password": "admin123", "display_name": "Администратор"},
]


async def seed_users(db: AsyncSession) -> None:
    """Create predefined users if they don't already exist."""
    for data in SEED_USERS:
        result = await db.execute(
            select(User).where(User.username == data["username"])
        )
        if result.scalar_one_or_none() is None:
            user = User(
                username=data["username"],
                password_hash=hash_password(data["password"]),
                display_name=data["display_name"],
            )
            db.add(user)
    await db.commit()


# ---------- Endpoints ----------

@router.post("/login", response_model=LoginResponse)
async def login(body: LoginRequest, db: AsyncSession = Depends(get_db)):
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
        user=UserOut(id=user.id, username=user.username, display_name=user.display_name),
    )


@router.get("/me", response_model=UserOut)
async def me(current_user: User = Depends(get_current_user)):
    return UserOut(
        id=current_user.id,
        username=current_user.username,
        display_name=current_user.display_name,
    )
