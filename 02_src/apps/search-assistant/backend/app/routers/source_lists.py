from __future__ import annotations

import json

from pydantic import BaseModel
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_current_user
from app.database import get_db
from app.models import SourceList, User

router = APIRouter(prefix="/api/source-lists", tags=["source-lists"])


# ---------- Schemas ----------

class SourceListOut(BaseModel):
    id: int
    name: str
    url_count: int
    created_at: str
    updated_at: str


class SourceListDetailOut(SourceListOut):
    urls: list[str]


class CreateSourceListRequest(BaseModel):
    name: str
    urls: list[str]


class UpdateSourceListRequest(BaseModel):
    name: str | None = None
    urls: list[str] | None = None


# ---------- Helpers ----------

def _to_out(sl: SourceList) -> SourceListOut:
    urls = json.loads(sl.urls_json)
    return SourceListOut(
        id=sl.id,
        name=sl.name,
        url_count=len(urls),
        created_at=sl.created_at.isoformat() if sl.created_at else "",
        updated_at=sl.updated_at.isoformat() if sl.updated_at else "",
    )


def _to_detail(sl: SourceList) -> SourceListDetailOut:
    urls = json.loads(sl.urls_json)
    return SourceListDetailOut(
        id=sl.id,
        name=sl.name,
        url_count=len(urls),
        urls=urls,
        created_at=sl.created_at.isoformat() if sl.created_at else "",
        updated_at=sl.updated_at.isoformat() if sl.updated_at else "",
    )


def _normalize_urls(urls: list[str]) -> list[str]:
    """Clean, extract domain, and deduplicate URLs.

    - Strips protocol (http/https) and paths, keeping only the domain
    - Preserves subdomains (docs.example.com ≠ example.com)
    - Deduplicates case-insensitively
    """
    from urllib.parse import urlparse

    seen = set()
    result = []
    for raw in urls:
        raw = raw.strip().strip('"').strip("'")
        if not raw or raw.startswith("#"):
            continue

        # Extract domain from URL
        if "://" not in raw:
            raw = "https://" + raw
        try:
            parsed = urlparse(raw)
            domain = parsed.hostname or parsed.path.split("/")[0]
        except Exception:
            domain = raw

        domain = domain.strip().rstrip(".").lower()
        if not domain:
            continue

        if domain not in seen:
            seen.add(domain)
            result.append(domain)
    return result


# ---------- Endpoints ----------

@router.get("", response_model=list[SourceListOut])
async def list_source_lists(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(SourceList)
        .where(SourceList.user_id == current_user.id)
        .order_by(SourceList.name)
    )
    return [_to_out(sl) for sl in result.scalars().all()]


@router.post("", response_model=SourceListDetailOut, status_code=status.HTTP_201_CREATED)
async def create_source_list(
    body: CreateSourceListRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    urls = _normalize_urls(body.urls)
    sl = SourceList(
        user_id=current_user.id,
        name=body.name,
        urls_json=json.dumps(urls, ensure_ascii=False),
    )
    db.add(sl)
    await db.commit()
    await db.refresh(sl)
    return _to_detail(sl)


@router.get("/{list_id}", response_model=SourceListDetailOut)
async def get_source_list(
    list_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(SourceList).where(SourceList.id == list_id, SourceList.user_id == current_user.id)
    )
    sl = result.scalar_one_or_none()
    if sl is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Source list not found")
    return _to_detail(sl)


@router.patch("/{list_id}", response_model=SourceListDetailOut)
async def update_source_list(
    list_id: int,
    body: UpdateSourceListRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(SourceList).where(SourceList.id == list_id, SourceList.user_id == current_user.id)
    )
    sl = result.scalar_one_or_none()
    if sl is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Source list not found")

    if body.name is not None:
        sl.name = body.name
    if body.urls is not None:
        sl.urls_json = json.dumps(_normalize_urls(body.urls), ensure_ascii=False)

    await db.commit()
    await db.refresh(sl)
    return _to_detail(sl)


@router.delete("/{list_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_source_list(
    list_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(SourceList).where(SourceList.id == list_id, SourceList.user_id == current_user.id)
    )
    sl = result.scalar_one_or_none()
    if sl is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Source list not found")
    await db.delete(sl)
    await db.commit()


@router.post("/{list_id}/import", response_model=SourceListDetailOut)
async def import_urls(
    list_id: int,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Import URLs from a text/CSV file (one URL per line). Appends to existing list."""
    result = await db.execute(
        select(SourceList).where(SourceList.id == list_id, SourceList.user_id == current_user.id)
    )
    sl = result.scalar_one_or_none()
    if sl is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Source list not found")

    content = await file.read()
    text = content.decode("utf-8", errors="ignore")
    # Parse: one URL per line, ignore empty lines and comments
    new_urls = [
        line.strip().split(",")[0].strip().strip('"')  # handle CSV first column
        for line in text.splitlines()
        if line.strip() and not line.strip().startswith("#")
    ]

    existing = json.loads(sl.urls_json)
    combined = _normalize_urls(existing + new_urls)
    sl.urls_json = json.dumps(combined, ensure_ascii=False)
    await db.commit()
    await db.refresh(sl)
    return _to_detail(sl)
