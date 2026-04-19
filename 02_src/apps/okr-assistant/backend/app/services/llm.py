"""LLM service — AsyncOpenAI client pointed at z.ai + tools schema.

TOOLS — OpenAI-compatible function-calling schemas per plan §4.
`stream_chat` — async-generator over z.ai Chat Completions, mirrors the
search-assistant pipeline.
"""

from __future__ import annotations

import json
import logging
from typing import Any, AsyncGenerator

from openai import AsyncOpenAI

from app.config import settings

logger = logging.getLogger(__name__)

# z.ai coding plan — OpenAI-compatible endpoint
_client = AsyncOpenAI(
    api_key=settings.ZAI_API_KEY,
    base_url="https://api.z.ai/api/coding/paas/v4/",
)

MODEL = "glm-5.1"
MODEL_FALLBACK = "glm-4.7"


# ---------------------------------------------------------------------------
# Tool schemas (OpenAI-compatible function-calling, plan §4)
#
# Contract reminders:
#   - `upsert_*` without `id` → create; with `id` → update existing artifact.
#   - `set_context` / `upsert_cadence` are singletons — backend does the upsert-by-kind.
#   - `set_context`: missing fields mean "do not touch"; at least one field required
#     (we allow all four to be optional at schema level, validate in tools.py).
#   - `set_phase` transitions the contour.phase enum — triggers `phase_change` SSE.
# ---------------------------------------------------------------------------

TOOLS: list[dict[str, Any]] = [
    {
        "type": "function",
        "function": {
            "name": "set_context",
            "description": (
                "Обновить карточку контекста контура (singleton). "
                "Передавай только те поля, которые меняются — отсутствие поля означает "
                "«не трогать». Вызывай сразу, как только из реплики извлекается "
                "миссия / приоритет / ограничение / стейкхолдер; можно комбинировать поля."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "mission": {
                        "type": "string",
                        "description": "Миссия/назначение единицы, 1–2 фразы.",
                    },
                    "priorities": {
                        "type": "array",
                        "items": {"type": "string"},
                        "description": (
                            "Полный список стратегических приоритетов на горизонт "
                            "(3–5 коротких строк). Замещает предыдущий список целиком."
                        ),
                    },
                    "constraints": {
                        "type": "array",
                        "items": {"type": "string"},
                        "description": (
                            "Ключевые ограничения и риски (бюджет, headcount, "
                            "зависимости, ожидаемые уточнения). Замещает предыдущий "
                            "список целиком."
                        ),
                    },
                    "stakeholders": {
                        "type": "array",
                        "items": {"type": "string"},
                        "description": (
                            "Стейкхолдеры — роли или имена. Замещает предыдущий "
                            "список целиком."
                        ),
                    },
                },
                "required": [],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "upsert_objective",
            "description": (
                "Создать или обновить Objective. Без `id` создаётся новый, "
                "с `id` — обновляется существующий (id получай из состояния контура). "
                "Вызывай немедленно, как только пользователь согласовал формулировку."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "id": {
                        "type": "string",
                        "description": "ID существующего Objective (uuid). Опускай для создания.",
                    },
                    "title": {
                        "type": "string",
                        "description": (
                            "Императивная формулировка цели амбиции, до 10 слов. "
                            "Без цифр и метрик (они живут в KR)."
                        ),
                    },
                    "description": {
                        "type": "string",
                        "description": "Развёрнутое описание цели, 1–3 предложения.",
                    },
                    "rationale": {
                        "type": "string",
                        "description": (
                            "Почему именно эта цель и именно сейчас — апелляция к "
                            "приоритетам контекста."
                        ),
                    },
                    "owner": {
                        "type": "string",
                        "description": "Имя или роль владельца Objective.",
                    },
                    "priority_link": {
                        "type": "string",
                        "description": (
                            "Точная строка приоритета из контекста, к которому "
                            "цель привязана. Опционально, но настоятельно рекомендуется."
                        ),
                    },
                    "team": {
                        "type": "string",
                        "description": (
                            "Название команды, владеющей Objective (например, "
                            "«Growth», «Ops», «Platform»). Опционально, ставь, "
                            "если пользователь явно назвал команду."
                        ),
                    },
                    "status": {
                        "type": "string",
                        "enum": ["draft", "progress", "done", "risk"],
                        "description": (
                            "Статус Objective. По умолчанию при создании ставь "
                            "`progress`. `draft` — только для гипотетических "
                            "формулировок, не согласованных пользователем. "
                            "`risk` — при явных сигналах отставания. `done` — "
                            "только когда пользователь явно подтвердил достижение."
                        ),
                    },
                    "progress": {
                        "type": "number",
                        "description": (
                            "Агрегированная оценка прогресса Objective, 0–100. "
                            "Дефолт 0 при создании; обновляй только когда "
                            "пользователь даёт конкретный сигнал «у нас уже 60%»."
                        ),
                    },
                    "deadline": {
                        "type": "string",
                        "description": (
                            "Дедлайн Objective. Обычно совпадает с "
                            "`contour.horizon`; ставь другой, только если "
                            "пользователь явно назвал свою дату."
                        ),
                    },
                },
                "required": ["title", "description", "rationale", "owner"],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "upsert_key_result",
            "description": (
                "Создать или обновить Key Result под Objective. Всегда требуется "
                "`objective_id`. Без `id` — создание, с `id` — обновление. "
                "Проверяй is_outcome: по умолчанию true, false ставь только при явном "
                "согласии пользователя после предложенной outcome-альтернативы."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "id": {
                        "type": "string",
                        "description": "ID существующего KR (uuid). Опускай для создания.",
                    },
                    "objective_id": {
                        "type": "string",
                        "description": "ID родительского Objective (обязательно).",
                    },
                    "formulation": {
                        "type": "string",
                        "description": (
                            "Полная измеримая формулировка KR, включая baseline→target "
                            "и единицу времени, например «снизить churn с 8% до 5% к концу Q1»."
                        ),
                    },
                    "metric_type": {
                        "type": "string",
                        "enum": ["growth", "achievement", "share", "binary"],
                        "description": (
                            "Тип метрики: growth — рост показателя, achievement — "
                            "дойти до абсолютного значения, share — доля, "
                            "binary — сделано/не сделано (применяй осторожно)."
                        ),
                    },
                    "baseline": {
                        "type": "string",
                        "description": (
                            "Исходное значение метрики. Если неизвестно — "
                            "«TBD, уточнит владелец», и добавь аннотацию об ожидаемом уточнении."
                        ),
                    },
                    "target": {
                        "type": "string",
                        "description": (
                            "Целевое значение. Стретч: 0.7 от target считается "
                            "успехом — это нормальная калибровка амбициозности."
                        ),
                    },
                    "unit": {
                        "type": "string",
                        "description": (
                            "Единица измерения: «%», «пользователи», «дни», «USD» и т.п."
                        ),
                    },
                    "owner": {
                        "type": "string",
                        "description": "Владелец метрики — кто отвечает за её движение.",
                    },
                    "data_source": {
                        "type": "string",
                        "description": (
                            "Источник фактических данных: «Amplitude», «CRM-выгрузка», "
                            "«квартальный NPS-опрос» и т.п."
                        ),
                    },
                    "is_outcome": {
                        "type": "boolean",
                        "description": (
                            "true (по умолчанию) — это результат/изменение мира; "
                            "false — осознанно сохранённая инициатива по настоянию владельца."
                        ),
                    },
                    "status": {
                        "type": "string",
                        "enum": ["draft", "progress", "done", "risk"],
                        "description": (
                            "Статус KR. По умолчанию при создании — `progress`. "
                            "`risk` — при явных сигналах, что метрика не достигнет "
                            "target (фактический показатель ухудшился, deadline "
                            "близко, прогресс отстаёт). `done` — пользователь "
                            "подтвердил достижение. `draft` — только для "
                            "предварительных формулировок до согласования."
                        ),
                    },
                    "progress": {
                        "type": "number",
                        "description": (
                            "Агрегированный прогресс KR, 0–100. Обновляй, когда "
                            "пользователь даёт сигнал (например, «прошли половину "
                            "пути» или вычисляется из current/baseline/target)."
                        ),
                    },
                    "current": {
                        "type": "number",
                        "description": (
                            "Текущее значение метрики между baseline и target "
                            "(например, «сейчас конверсия 5.2» при baseline 4 / "
                            "target 7). Обновляй при явном упоминании фактического "
                            "значения пользователем."
                        ),
                    },
                    "deadline": {
                        "type": "string",
                        "description": (
                            "Дедлайн KR. Обычно совпадает с `contour.horizon`; "
                            "ставь другой, только если пользователь явно сказал, "
                            "например «этот KR закрываем до середины квартала»."
                        ),
                    },
                },
                "required": [
                    "objective_id",
                    "formulation",
                    "metric_type",
                    "baseline",
                    "target",
                    "owner",
                    "data_source",
                ],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "upsert_initiative",
            "description": (
                "Создать или обновить Initiative под KR. В POC опциональный артефакт — "
                "создавай только если пользователь сам поднял тему конкретных проектов "
                "под KR. Требуется `key_result_id`."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "id": {
                        "type": "string",
                        "description": "ID существующей инициативы (uuid). Опускай для создания.",
                    },
                    "key_result_id": {
                        "type": "string",
                        "description": "ID родительского Key Result (обязательно).",
                    },
                    "title": {
                        "type": "string",
                        "description": "Короткое название инициативы/проекта.",
                    },
                    "description": {
                        "type": "string",
                        "description": "Что именно делается в рамках инициативы, 1–3 предложения.",
                    },
                    "owner": {
                        "type": "string",
                        "description": (
                            "Владелец инициативы — конкретный человек или роль. "
                            "Опционально, но желательно фиксировать, когда "
                            "пользователь называет ответственного."
                        ),
                    },
                    "due": {
                        "type": "string",
                        "description": (
                            "Дедлайн инициативы — дата или фраза («конец января», "
                            "«середина Q1»). Опционально."
                        ),
                    },
                },
                "required": ["key_result_id", "title", "description"],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "upsert_checkpoint",
            "description": (
                "Создать или обновить контрольную точку (checkpoint) — "
                "отдельную запись в каденции. Без `id` — создание, с `id` — "
                "обновление существующей. Вызывай в фазе `cadence`, когда "
                "пользователь согласовал конкретный регулярный или разовый "
                "чекин (еженедельный статус, ежемесячное ретро, квартальное ревью)."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "id": {
                        "type": "string",
                        "description": "ID существующего checkpoint (uuid). Опускай для создания.",
                    },
                    "when": {
                        "type": "string",
                        "description": (
                            "Когда проводится: «понедельники 10:00», «Пн. 12 янв, 10:00», "
                            "«первая пятница месяца». Допустима свободная формулировка."
                        ),
                    },
                    "what": {
                        "type": "string",
                        "description": (
                            "Что обсуждается: «статус по KR», «ежемесячный пульс», "
                            "«финальный ревью квартала»."
                        ),
                    },
                    "who": {
                        "type": "array",
                        "items": {"type": "string"},
                        "description": (
                            "Участники — список ролей или имён: «CEO», «маркетинг», "
                            "«владельцы KR»."
                        ),
                    },
                    "format": {
                        "type": "string",
                        "description": (
                            "Формат: «30 мин async+sync», «45 мин синхронно», "
                            "«async через дашборд + комментарии»."
                        ),
                    },
                },
                "required": ["when", "what", "who", "format"],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "upsert_cadence",
            "description": (
                "Зафиксировать план каденции и чекинов (singleton на контур, всегда "
                "полная замена). Вызывай в фазе cadence после согласования с пользователем."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "frequency": {
                        "type": "string",
                        "description": (
                            "Частота чекинов: «weekly», «bi-weekly», «monthly» и т.п."
                        ),
                    },
                    "format": {
                        "type": "string",
                        "description": (
                            "Формат чекинов и ретроспектив: длительность, канал, "
                            "что обсуждается."
                        ),
                    },
                    "participants": {
                        "type": "array",
                        "items": {"type": "string"},
                        "description": "Участники чекинов — роли или имена.",
                    },
                    "escalation_criteria": {
                        "type": "array",
                        "items": {"type": "string"},
                        "description": (
                            "Триггеры эскалации: условия, при которых проблема "
                            "выносится на уровень выше."
                        ),
                    },
                },
                "required": ["frequency", "format", "participants", "escalation_criteria"],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "delete_artifact",
            "description": (
                "Удалить артефакт по id. Каскад (Objective → KR → Initiatives) делает "
                "backend. Вызывай при явной просьбе пользователя убрать цель / KR / "
                "инициативу / аннотацию."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "id": {
                        "type": "string",
                        "description": "ID удаляемого артефакта (uuid).",
                    },
                },
                "required": ["id"],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "set_phase",
            "description": (
                "Перевести контур в новую фазу. Вызывай, когда текущая фаза "
                "содержательно закрыта, ДО первого вопроса новой фазы — чтобы UI успел "
                "перерисовать PhaseStepper."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "phase": {
                        "type": "string",
                        "enum": [
                            "context",
                            "objectives",
                            "key_results",
                            "alignment",
                            "cadence",
                            "review",
                        ],
                        "description": "Новая фаза контура.",
                    },
                },
                "required": ["phase"],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "add_annotation",
            "description": (
                "Зафиксировать содержательное решение или ожидаемое уточнение "
                "(«TBD baseline», «обоснование выбора приоритета», «причина сохранения "
                "KR как initiative»). Привязывай к конкретным артефактам через "
                "related_artifact_ids когда уместно."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "summary": {
                        "type": "string",
                        "description": (
                            "Короткий текст аннотации. Для пробелов используй префикс "
                            "«ожидается уточнение:»."
                        ),
                    },
                    "related_artifact_ids": {
                        "type": "array",
                        "items": {"type": "string"},
                        "description": (
                            "ID артефактов, к которым относится аннотация (Objective, "
                            "KR, Initiative и т.п.). Опционально."
                        ),
                    },
                },
                "required": ["summary"],
                "additionalProperties": False,
            },
        },
    },
]


async def stream_chat(
    messages: list[dict[str, Any]],
    tools: list[dict[str, Any]] | None = None,
    model: str | None = None,
) -> AsyncGenerator[dict[str, Any], None]:
    """Stream assistant text deltas and tool-call events from z.ai.

    Yields:
      {"type": "text_delta", "delta": str} — per streaming token
      {"type": "tool_calls", "tool_calls": [{"id", "name", "arguments": dict}, ...]}
      {"type": "done"}

    The generator always terminates with exactly one "tool_calls" or "done" event.
    Errors from z.ai propagate to the caller.
    """
    target_model = model or MODEL
    effective_tools = tools if tools is not None else TOOLS

    try:
        response = await _client.chat.completions.create(
            model=target_model,
            messages=messages,
            tools=effective_tools,
            stream=True,
            temperature=0.3,
        )
    except Exception as e:
        if target_model == MODEL and MODEL_FALLBACK:
            logger.warning("GLM-5.1 failed (%s), falling back to %s", e, MODEL_FALLBACK)
            response = await _client.chat.completions.create(
                model=MODEL_FALLBACK,
                messages=messages,
                tools=effective_tools,
                stream=True,
                temperature=0.3,
            )
        else:
            raise

    # Accumulated tool_calls keyed by their `index` in the OpenAI delta stream
    accumulated: dict[int, dict[str, str]] = {}
    has_tool_calls = False

    async for chunk in response:
        if not chunk.choices:
            continue
        choice = chunk.choices[0]
        delta = choice.delta

        if delta is None:
            continue

        finish_reason = choice.finish_reason

        # Text content
        if delta.content:
            yield {"type": "text_delta", "delta": delta.content}

        # Tool calls (streamed in pieces; accumulate by index)
        if delta.tool_calls:
            has_tool_calls = True
            for tc in delta.tool_calls:
                idx = tc.index
                slot = accumulated.setdefault(
                    idx, {"id": "", "name": "", "arguments": ""}
                )
                if tc.id:
                    slot["id"] = tc.id
                if tc.function:
                    if tc.function.name:
                        slot["name"] = tc.function.name
                    if tc.function.arguments:
                        slot["arguments"] += tc.function.arguments

        if finish_reason == "tool_calls" or (
            finish_reason == "stop" and has_tool_calls
        ):
            parsed: list[dict[str, Any]] = []
            for idx in sorted(accumulated):
                item = accumulated[idx]
                raw_args = item["arguments"] or "{}"
                try:
                    args = json.loads(raw_args)
                except json.JSONDecodeError as exc:
                    print(
                        f"[stream_chat] WARN: tool_call arguments JSON parse failed "
                        f"(name={item['name']}, raw={raw_args!r}): {exc}"
                    )
                    args = {}
                parsed.append(
                    {"id": item["id"], "name": item["name"], "arguments": args}
                )
            yield {"type": "tool_calls", "tool_calls": parsed}
            return

        if finish_reason == "stop":
            yield {"type": "done"}
            return

    # Stream ended without an explicit finish_reason stop/tool_calls
    yield {"type": "done"}
