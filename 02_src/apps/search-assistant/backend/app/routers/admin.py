from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path

from pydantic import BaseModel
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_current_user, hash_password
from app.database import get_db
from app.models import SearchTask, User

DATA_DIR = Path(__file__).resolve().parent.parent.parent / "data"

router = APIRouter(prefix="/api/admin", tags=["admin"])


def _require_admin(user: User) -> None:
    if user.username != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin access required")


# ---------- Schemas ----------

class UserOut(BaseModel):
    id: int
    username: str
    display_name: str

    class Config:
        from_attributes = True


class UserWithPasswordOut(UserOut):
    """Returned after create/update so admin sees the password they just set."""
    password: str


class CreateUserRequest(BaseModel):
    username: str
    password: str
    display_name: str


class UpdateUserRequest(BaseModel):
    display_name: str | None = None
    password: str | None = None


# ---------- Endpoints ----------

@router.get("/users", response_model=list[UserOut])
async def list_users(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    _require_admin(current_user)
    result = await db.execute(select(User).order_by(User.id))
    return [UserOut.model_validate(u) for u in result.scalars().all()]


@router.post("/users", response_model=UserWithPasswordOut, status_code=status.HTTP_201_CREATED)
async def create_user(
    body: CreateUserRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    _require_admin(current_user)

    existing = await db.execute(select(User).where(User.username == body.username))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Username already exists")

    user = User(
        username=body.username,
        password_hash=hash_password(body.password),
        display_name=body.display_name,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return UserWithPasswordOut(
        id=user.id,
        username=user.username,
        display_name=user.display_name,
        password=body.password,
    )


@router.patch("/users/{user_id}", response_model=UserWithPasswordOut)
async def update_user(
    user_id: int,
    body: UpdateUserRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    _require_admin(current_user)

    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    if body.display_name is not None:
        user.display_name = body.display_name
    if body.password is not None:
        user.password_hash = hash_password(body.password)

    await db.commit()
    await db.refresh(user)
    return UserWithPasswordOut(
        id=user.id,
        username=user.username,
        display_name=user.display_name,
        password=body.password if body.password is not None else "••• (не изменён)",
    )


@router.delete("/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_user(
    user_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    _require_admin(current_user)

    if current_user.id == user_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot delete yourself")

    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    await db.delete(user)
    await db.commit()


# ---------- Search Tasks Management ----------

class SearchTaskOut(BaseModel):
    id: int
    session_id: str
    status: str
    search_type: str | None = None
    file_path: str | None = None
    created_at: str | None = None
    completed_at: str | None = None
    result_size_bytes: int | None = None


@router.get("/tasks", response_model=list[SearchTaskOut])
async def list_search_tasks(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List all search tasks with storage info."""
    _require_admin(current_user)
    result = await db.execute(select(SearchTask).order_by(SearchTask.created_at.desc()))
    tasks = result.scalars().all()
    out = []
    for t in tasks:
        import json as _json
        search_type = None
        try:
            p = _json.loads(t.search_params_json)
            search_type = p.get("search_type")
        except Exception:
            pass
        result_size = len(t.result_json.encode("utf-8")) if t.result_json else 0
        out.append(SearchTaskOut(
            id=t.id,
            session_id=t.session_id,
            status=t.status,
            search_type=search_type,
            file_path=t.file_path,
            created_at=t.created_at.isoformat() if t.created_at else None,
            completed_at=t.completed_at.isoformat() if t.completed_at else None,
            result_size_bytes=result_size,
        ))
    return out


@router.delete("/tasks/cleanup")
async def cleanup_old_tasks(
    older_than_days: int = Query(default=90, description="Удалить задачи старше N дней"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Delete search tasks (and their files) older than specified days."""
    _require_admin(current_user)

    cutoff = datetime.now(timezone.utc).replace(
        hour=0, minute=0, second=0, microsecond=0
    )
    from datetime import timedelta
    cutoff = cutoff - timedelta(days=older_than_days)

    result = await db.execute(
        select(SearchTask).where(SearchTask.created_at < cutoff)
    )
    old_tasks = result.scalars().all()

    deleted_count = 0
    freed_files = 0
    for task in old_tasks:
        # Delete associated file
        if task.file_path:
            file_path = DATA_DIR / task.file_path
            if file_path.exists():
                file_path.unlink()
                freed_files += 1
        await db.delete(task)
        deleted_count += 1

    await db.commit()
    return {
        "deleted_tasks": deleted_count,
        "deleted_files": freed_files,
        "cutoff_date": cutoff.isoformat(),
    }
