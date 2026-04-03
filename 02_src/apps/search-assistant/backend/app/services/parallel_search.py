from __future__ import annotations

import json
import logging
from typing import Any

import httpx

from app.config import settings

logger = logging.getLogger(__name__)

API_BASE = "https://api.parallel.ai/v1"

# Predefined output schemas for common search types
NEWS_SCHEMA = {
    "json_schema": {
        "type": "object",
        "properties": {
            "items": {
                "type": "array",
                "description": "Список найденных новостей",
                "items": {
                    "type": "object",
                    "properties": {
                        "section": {"type": "string", "description": "Тематический раздел"},
                        "title": {"type": "string", "description": "Заголовок новости"},
                        "source": {"type": "string", "description": "Название источника"},
                        "date": {"type": "string", "description": "Дата публикации"},
                        "url": {"type": "string", "description": "Ссылка на источник"},
                        "summary": {
                            "type": "string",
                            "description": "Развёрнутое описание (5-7 предложений с ключевыми фактами)",
                        },
                    },
                    "required": ["title", "source", "url", "summary"],
                },
            },
        },
        "required": ["items"],
    },
    "type": "json",
}

EVENTS_SCHEMA = {
    "json_schema": {
        "type": "object",
        "properties": {
            "items": {
                "type": "array",
                "description": "Список найденных мероприятий",
                "items": {
                    "type": "object",
                    "properties": {
                        "organizer": {"type": "string", "description": "Организатор мероприятия"},
                        "event_name": {"type": "string", "description": "Название мероприятия"},
                        "date": {"type": "string", "description": "Дата проведения"},
                        "location": {"type": "string", "description": "Место проведения (город, страна)"},
                        "url": {"type": "string", "description": "Ссылка на страницу мероприятия"},
                        "cost": {"type": "string", "description": "Стоимость участия"},
                        "contacts": {"type": "string", "description": "Контакты организаторов"},
                        "agenda_summary": {
                            "type": "string",
                            "description": "Краткое описание повестки (5-7 предложений)",
                        },
                    },
                    "required": ["organizer", "event_name", "date", "location", "url"],
                },
            },
        },
        "required": ["items"],
    },
    "type": "json",
}


def build_output_schema(
    search_type: str,
    custom_columns: list[dict] | None = None,
) -> dict | None:
    """Build output schema based on search type or custom columns."""
    if search_type == "research":
        return None  # free-form text for research

    if custom_columns:
        properties = {}
        required = []
        for col in custom_columns:
            properties[col["name"]] = {
                "type": "string",
                "description": col["description"],
            }
            required.append(col["name"])
        return {
            "json_schema": {
                "type": "object",
                "properties": {
                    "items": {
                        "type": "array",
                        "description": "Результаты поиска",
                        "items": {
                            "type": "object",
                            "properties": properties,
                            "required": required,
                        },
                    },
                },
                "required": ["items"],
            },
            "type": "json",
        }

    if search_type == "news":
        return NEWS_SCHEMA
    if search_type == "events":
        return EVENTS_SCHEMA

    return None


async def create_task(
    search_prompt: str,
    processor: str = "ultra",
    output_schema: dict | None = None,
    source_domains: list[str] | None = None,
) -> dict:
    """
    Create a search task via Parallel API.

    Returns dict with: run_id, status, is_active
    """
    payload: dict[str, Any] = {
        "input": search_prompt,
        "processor": processor,
    }
    if output_schema:
        payload["task_spec"] = {"output_schema": output_schema}
    if source_domains:
        payload["source_policy"] = {"include_domains": source_domains}

    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.post(
            f"{API_BASE}/tasks/runs",
            json=payload,
            headers={
                "Content-Type": "application/json",
                "x-api-key": settings.PARALLEL_API_KEY,
            },
        )

    if resp.status_code != 202:
        logger.error("Parallel API error %s: %s", resp.status_code, resp.text)
        raise RuntimeError(f"Parallel API error: {resp.status_code} - {resp.text}")

    data = resp.json()
    return {
        "run_id": data["run_id"],
        "status": data.get("status", "queued"),
        "is_active": data.get("is_active", True),
    }


async def check_status(run_id: str) -> dict:
    """
    Check task status.

    Returns dict with: status, is_active, warnings
    """
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.get(
            f"{API_BASE}/tasks/runs/{run_id}",
            headers={"x-api-key": settings.PARALLEL_API_KEY},
        )

    if resp.status_code != 200:
        raise RuntimeError(f"Status check error: {resp.status_code}")

    data = resp.json()
    return {
        "status": data.get("status", "unknown"),
        "is_active": data.get("is_active", False),
        "warnings": data.get("warnings", []),
    }


async def get_result(run_id: str) -> dict:
    """
    Get task result.

    Returns the full result dict with output.content and output.basis.
    """
    async with httpx.AsyncClient(timeout=60) as client:
        resp = await client.get(
            f"{API_BASE}/tasks/runs/{run_id}/result",
            headers={"x-api-key": settings.PARALLEL_API_KEY},
        )

    if resp.status_code != 200:
        raise RuntimeError(f"Result fetch error: {resp.status_code}")

    return resp.json()
