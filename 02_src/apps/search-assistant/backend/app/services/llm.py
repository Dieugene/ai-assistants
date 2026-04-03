from __future__ import annotations

import json
import logging
from typing import AsyncGenerator

from openai import AsyncOpenAI

from app.config import settings

logger = logging.getLogger(__name__)

# z.ai coding plan — OpenAI-compatible
client = AsyncOpenAI(
    api_key=settings.ZAI_API_KEY,
    base_url="https://api.z.ai/api/coding/paas/v4/",
)

MODEL = "glm-5.1"
MODEL_FALLBACK = "glm-4.7"

# Tool definitions for the search assistant
TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "create_search",
            "description": (
                "Создать задачу глубокого поиска информации в интернете. "
                "Вызывай эту функцию, когда пользователь хочет найти информацию "
                "и ты уже собрал все необходимые параметры."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "search_prompt": {
                        "type": "string",
                        "description": (
                            "Полный текст поискового запроса для ИИ-поисковой системы. "
                            "Должен содержать: что искать, за какой период, в каких источниках, "
                            "какие фильтры применить, требования к результатам. "
                            "Пиши подробно и конкретно — это прямая инструкция для поисковика."
                        ),
                    },
                    "search_type": {
                        "type": "string",
                        "enum": ["news", "events", "research"],
                        "description": (
                            "Тип поиска: news — подборка новостей, events — поиск мероприятий, "
                            "research — аналитический обзор (свободный текст)."
                        ),
                    },
                    "processor": {
                        "type": "string",
                        "enum": ["core", "pro", "ultra"],
                        "description": "Уровень глубины поиска. По умолчанию ultra.",
                        "default": "ultra",
                    },
                    "custom_columns": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "name": {"type": "string", "description": "Имя колонки (латиницей, snake_case)"},
                                "title": {"type": "string", "description": "Заголовок колонки на русском"},
                                "description": {"type": "string", "description": "Описание содержимого колонки"},
                            },
                            "required": ["name", "title", "description"],
                        },
                        "description": (
                            "Пользовательские колонки для табличного вывода. "
                            "Указывай только если стандартные колонки для search_type не подходят."
                        ),
                    },
                    "include_basis": {
                        "type": "boolean",
                        "description": "Включить источники и обоснования (basis) в результат.",
                        "default": True,
                    },
                    "confirmed": {
                        "type": "boolean",
                        "description": (
                            "Установи true ТОЛЬКО после явного подтверждения пользователя. "
                            "Без confirmed=true поиск НЕ запустится, будут возвращены параметры для подтверждения."
                        ),
                        "default": False,
                    },
                },
                "required": ["search_prompt", "search_type"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_search_status",
            "description": "Проверить статус выполняющегося поиска.",
            "parameters": {
                "type": "object",
                "properties": {
                    "task_id": {
                        "type": "integer",
                        "description": "ID задачи поиска.",
                    },
                },
                "required": ["task_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "reformat_results",
            "description": (
                "Переформатировать результаты ранее выполненного поиска. "
                "Используй когда пользователь хочет получить результаты в другом формате, "
                "с другими колонками, включить/исключить источники, или сконвертировать "
                "из Excel в текст или наоборот — без повторного поиска."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "task_id": {
                        "type": "integer",
                        "description": "ID задачи поиска, результаты которой нужно переформатировать.",
                    },
                    "output_format": {
                        "type": "string",
                        "enum": ["excel", "docx", "text"],
                        "description": "Формат вывода: excel — таблица, docx — документ Word, text — текст в чат.",
                    },
                    "custom_columns": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "name": {"type": "string"},
                                "title": {"type": "string"},
                                "description": {"type": "string"},
                            },
                            "required": ["name", "title", "description"],
                        },
                        "description": "Новые колонки для табличного формата (если нужны другие).",
                    },
                    "include_basis": {
                        "type": "boolean",
                        "description": "Включить источники в новый файл.",
                        "default": True,
                    },
                },
                "required": ["task_id", "output_format"],
            },
        },
    },
]


async def stream_chat(
    messages: list[dict],
    model: str | None = None,
) -> AsyncGenerator[dict, None]:
    """
    Stream chat completion from z.ai GLM.

    Yields dicts:
      {"type": "text_delta", "content": "chunk"}
      {"type": "tool_calls", "tool_calls": [...]}
      {"type": "done"}
    """
    target_model = model or MODEL

    try:
        response = await client.chat.completions.create(
            model=target_model,
            messages=messages,
            tools=TOOLS,
            stream=True,
            temperature=0.3,
        )
    except Exception as e:
        if target_model == MODEL and MODEL_FALLBACK:
            logger.warning("GLM-5.1 failed (%s), falling back to GLM-5", e)
            response = await client.chat.completions.create(
                model=MODEL_FALLBACK,
                messages=messages,
                tools=TOOLS,
                stream=True,
                temperature=0.3,
            )
        else:
            raise

    accumulated_tool_calls: dict[int, dict] = {}
    has_tool_calls = False

    async for chunk in response:
        delta = chunk.choices[0].delta if chunk.choices else None
        if delta is None:
            continue

        finish_reason = chunk.choices[0].finish_reason

        # Text content
        if delta.content:
            yield {"type": "text_delta", "content": delta.content}

        # Tool calls (accumulated across chunks)
        if delta.tool_calls:
            has_tool_calls = True
            for tc in delta.tool_calls:
                idx = tc.index
                if idx not in accumulated_tool_calls:
                    accumulated_tool_calls[idx] = {
                        "id": tc.id or "",
                        "type": "function",
                        "function": {"name": "", "arguments": ""},
                    }
                if tc.id:
                    accumulated_tool_calls[idx]["id"] = tc.id
                if tc.function:
                    if tc.function.name:
                        accumulated_tool_calls[idx]["function"]["name"] = tc.function.name
                    if tc.function.arguments:
                        accumulated_tool_calls[idx]["function"]["arguments"] += tc.function.arguments

        if finish_reason == "tool_calls" or (finish_reason == "stop" and has_tool_calls):
            tool_calls_list = [accumulated_tool_calls[i] for i in sorted(accumulated_tool_calls)]
            yield {"type": "tool_calls", "tool_calls": tool_calls_list}
            return

    yield {"type": "done"}


async def single_chat(
    messages: list[dict],
    model: str | None = None,
) -> str:
    """Non-streaming chat completion. Returns the full text response."""
    target_model = model or MODEL

    try:
        response = await client.chat.completions.create(
            model=target_model,
            messages=messages,
            temperature=0.3,
        )
    except Exception:
        if target_model == MODEL and MODEL_FALLBACK:
            response = await client.chat.completions.create(
                model=MODEL_FALLBACK,
                messages=messages,
                temperature=0.3,
            )
        else:
            raise

    return response.choices[0].message.content or ""
