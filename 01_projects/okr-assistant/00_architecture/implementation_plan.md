# Implementation Plan: OKR Assistant

> **Режим исполнения:** one-shot автономная разработка с субагентами. План служит архитектурным контрактом для брифов субагентов, а не TDD-стори.

**Goal.** POC OKR-ассистента: диалог-консультант ведёт пользователя через фазы построения OKR-контура, артефакты (контекст, Objectives, KR, каденция, инициативы) обновляются справа в реальном времени через LLM tool-calling, финальный экспорт — xlsx.

**Architecture.** Монорепо: код в `02_src/apps/okr-assistant/{backend,frontend}`, проектные документы — в `01_projects/okr-assistant/`. Backend — клон паттерна search-assistant (FastAPI async + SQLAlchemy + SQLite + JWT + SSE + AsyncOpenAI-к-z.ai), добавлен слой артефактов и OKR-tools. Frontend — новый Vite+TS проект, собственная CSS design-system прототипа (без assistant-ui / shadcn / Tailwind), портированные компоненты прототипа подключены к бэкенду через REST + SSE. Единственный источник правды — SQLite на сервере; клиент ведёт только ephemeral UI-state.

**Tech Stack.**
- **Backend:** Python 3.13, FastAPI, SQLAlchemy 2 async + aiosqlite, SQLite, passlib[bcrypt], python-jose, sse-starlette, openai (AsyncOpenAI → z.ai), openpyxl, httpx.
- **Frontend:** Node 22, Vite, React 19, TypeScript 5.7, react-router-dom 7, react-markdown + remark-gfm, lucide-react.
- **LLM:** z.ai GLM-5.1 через OpenAI-совместимый endpoint `https://api.z.ai/api/coding/paas/v4/`. Fallback: `glm-4.7`.
- **Prod:** Dockerfile (multi-stage frontend + python backend) + nginx (SPA + `/api/*` proxy, SSE-friendly), docker-compose.
- **Тестирование:** боевое, без моков. Интеграционный прогон — chrome-devtools MCP.

---

## 1. Модель данных

SQLite, async SQLAlchemy, single-process. Таблицы:

```python
class User:
    id: int (pk)
    username: str (unique)
    password_hash: str
    display_name: str
    created_at: datetime

class Contour:
    id: str (uuid, pk)
    user_id: int (fk User.id)              # владелец (в POC = создатель)
    level: str                              # "company" | "bu" | "team" | "function" | "project"
    horizon: str                            # свободный текст: "Q1 2026", "H1 2026"
    title: str
    phase: str                              # "context" | "objectives" | "key_results" | "alignment" | "cadence" | "review"
    status: str                             # "draft" | "in_progress" | "agreed" | "exported"
    created_at: datetime
    updated_at: datetime

class Message:
    id: int (pk)
    contour_id: str (fk)
    role: str                               # "user" | "assistant" | "tool"
    content: str                            # user-видимый текст; для role="tool" — JSON-результат
    tool_calls_json: text | null            # сериализованный список tool_calls (для role="assistant")
    tool_call_id: str | null                # для role="tool"
    created_at: datetime

class Artifact:
    id: str (uuid, pk)
    contour_id: str (fk)
    kind: str                               # см. ниже
    data_json: text                         # структурированные поля, зависит от kind
    parent_id: str | null                   # KR→Objective, initiative→KR
    position: int                           # порядок внутри parent
    created_at: datetime
    updated_at: datetime
```

### Типы артефактов (`Artifact.kind`)

| kind          | parent_id            | Поля в data_json                                                                                                                                                               |
|---------------|----------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `context`     | null (singleton)     | `mission`, `priorities[]` (3–5), `constraints[]`, `stakeholders[]`                                                                                                             |
| `objective`   | null                 | `title`, `description`, `rationale`, `owner`, `priority_link` (ссылка на приоритет контекста, текст)                                                                            |
| `key_result`  | objective.id         | `formulation`, `metric_type` (`growth` \| `achievement` \| `share` \| `binary`), `baseline`, `target`, `unit`, `owner`, `data_source`, `is_outcome` (bool, по умолчанию true)  |
| `initiative`  | key_result.id        | `title`, `description`                                                                                                                                                         |
| `cadence`     | null (singleton)     | `frequency` (напр. "weekly"), `format`, `participants[]`, `escalation_criteria[]`                                                                                               |
| `annotation`  | null                 | `summary`, `related_artifact_ids[]`                                                                                                                                            |

`context`, `cadence` — singletons на контур (upsert по kind). `objective`/`key_result`/`initiative`/`annotation` — коллекции.

---

## 2. REST API

Префикс `/api`. JWT Bearer во всех, кроме `/auth/login` и `/health`.

| Метод | Путь                                 | Тело / Возврат                                                   |
|-------|--------------------------------------|------------------------------------------------------------------|
| POST  | `/auth/login`                        | `{username, password}` → `{token, user}`                         |
| GET   | `/auth/me`                           | → `{user}`                                                       |
| GET   | `/contours`                          | → `[ContourSummary]` (id, title, level, horizon, phase, status, updated_at, counts: objectives/key_results) |
| POST  | `/contours`                          | `{level, horizon, title}` → `Contour`                            |
| GET   | `/contours/{id}`                     | → `{contour, artifacts[], messages[]}`                           |
| PATCH | `/contours/{id}`                     | `{title?, status?}` → `Contour`                                  |
| DELETE| `/contours/{id}`                     | → `ok`                                                           |
| GET   | `/contours/{id}/artifacts`           | → `[Artifact]`                                                   |
| POST  | `/chat/{contour_id}`                 | `{message}` → **SSE-stream** (см. §3)                            |
| POST  | `/contours/{id}/export`              | → `{file_id, filename}`                                          |
| GET   | `/files/{file_id}`                   | → бинарник xlsx                                                  |
| GET   | `/health`                            | → `{ok:true}`                                                    |

`ContourSummary` возвращает пересчитанные агрегаты (кол-во objectives/KR) — одним SQL-join'ом.

---

## 3. SSE-события (`POST /chat/{contour_id}`)

Формат `data: <json>\n\n`. Типы событий:

| event              | payload                                                                            | когда                                                                   |
|--------------------|------------------------------------------------------------------------------------|-------------------------------------------------------------------------|
| `message_delta`    | `{delta: "..."}`                                                                   | очередной токен ответа ассистента                                       |
| `tool_call_start`  | `{id, name, arguments_preview}`                                                    | LLM вызвал tool (UI показывает «ассистент обновляет артефакт…»)         |
| `tool_call_end`    | `{id, name, result: {...}}`                                                        | tool отработан                                                          |
| `artifact_upsert`  | `Artifact`                                                                         | эхо изменения артефакта (UI merge'ит в локальный state)                 |
| `artifact_delete`  | `{id}`                                                                             | артефакт удалён                                                         |
| `phase_change`     | `{phase}`                                                                          | сменилась фаза контура                                                  |
| `message_saved`    | `{message_id}`                                                                     | финальный текст ассистента сохранён в БД                                |
| `done`             | `{}`                                                                               | turn завершён                                                           |
| `error`            | `{message, recoverable: bool}`                                                     | ошибка                                                                  |

Backend работает в цикле max 5 tool-round'ов (как в search-assistant).

---

## 4. LLM tools

Все tools описываются в OpenAI-совместимом function-schema формате. Реализация в `_execute_tool()` мутирует БД и эмитит соответствующий `artifact_upsert` / `artifact_delete` / `phase_change` SSE-event.

| name                   | arguments                                                                                                                                              | возврат (JSON в роль `tool`)            |
|------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------|
| `set_context`          | `{mission, priorities[], constraints[], stakeholders[]}` — любая комбинация полей, missing = не трогать                                                | `{context: Artifact}`                   |
| `upsert_objective`     | `{id?, title, description, rationale, owner, priority_link?}`                                                                                          | `{objective: Artifact}`                 |
| `upsert_key_result`    | `{id?, objective_id, formulation, metric_type, baseline, target, unit?, owner, data_source, is_outcome?}`                                              | `{key_result: Artifact}`                |
| `upsert_initiative`    | `{id?, key_result_id, title, description}`                                                                                                             | `{initiative: Artifact}`                |
| `upsert_cadence`       | `{frequency, format, participants[], escalation_criteria[]}`                                                                                           | `{cadence: Artifact}`                   |
| `delete_artifact`      | `{id}`                                                                                                                                                 | `{ok: true}`                            |
| `set_phase`            | `{phase}` — одно из context/objectives/key_results/alignment/cadence/review                                                                             | `{phase}`                               |
| `add_annotation`       | `{summary, related_artifact_ids[]}`                                                                                                                    | `{annotation: Artifact}`                |

`upsert_*` без `id` — create; с `id` — update (валидируем принадлежность контуру). Тулы не делают «частичный merge» полей снаружи; LLM всегда отдаёт целевое состояние ключевых полей. Бэк мерджит data_json поверх существующего.

---

## 5. Методология (system prompt — контракт)

Полный текст — в `backend/app/prompts/okr_system.py`. Каркас:

1. **Идентичность.** «Ты — Cadence, консультант-методолог по OKR. Ты ведёшь диалог, а не отвечаешь. Пользователь может не знать OKR — это нормально.»
2. **Контур и фазы.** Описание 6 фаз (context → objectives → key_results → alignment → cadence → review). Правила: проходим последовательно, возвращаемся по запросу или при обнаружении пробелов. Переключаем фазу через `set_phase`, когда текущая фаза содержательно закрыта.
3. **Правила по содержанию.**
   - Objectives: 2–5 штук, каждый привязан к одному из приоритетов контекста.
   - KR: 3–5 на Objective. Активная проверка «outcome vs initiative». Если формулировка = инициатива, предложить переформулировать в результат; `is_outcome=false` ставить только с явным согласием пользователя.
   - Метрика: baseline обязателен (если неизвестен — фиксируем «TBD» и включаем в «ожидается уточнение»). Target амбициозный (ориентир 0.7 — успех).
   - Каденция: дефолт — недельные чекины + квартальный ретро, но спрашиваем подтверждение.
4. **Tool-use.** Как только из реплики извлекается структурная единица (приоритет, цель, KR, метрика) — немедленно вызываем соответствующий upsert. Не накапливаем в тексте. Если пользователь редактирует вручную — обращаемся к артефакту по id в последующих tool-call'ах.
5. **Язык.** Зеркалим язык и термины пользователя (рус/англ, «цели» vs «задачи»).
6. **Остановка.** Если пользователь не готов отвечать — фиксируем в контексте/аннотации метку «ожидается уточнение» и идём дальше.
7. **Не делаем.** Не пишем JSON пользователю; не дублируем содержимое артефактов в тексте (UI их уже показывает); не выходим за рамки методологии POC.

Alignment-фаза в POC — лёгкая: если это первый/единственный контур пользователя, закрываем одним-двумя вопросами «с кем это стыкуется?» и идём дальше.

---

## 6. Layout файлов

### Backend — `02_src/apps/okr-assistant/backend/`

```
app/
├── __init__.py
├── main.py                     # FastAPI app, lifespan (create_all + seed_users), CORS, health
├── config.py                   # Settings (Pydantic): ZAI_API_KEY, JWT_SECRET, DATABASE_URL, DATA_DIR
├── database.py                 # async engine + async_sessionmaker + get_db dependency
├── models.py                   # User, Contour, Message, Artifact (+enums как Literal/str)
├── schemas.py                  # Pydantic-схемы API (ContourOut, ArtifactOut, MessageOut, ...)
├── auth.py                     # bcrypt hash/verify, JWT encode/decode, get_current_user dep
├── prompts/
│   ├── __init__.py
│   └── okr_system.py           # OKR_SYSTEM_PROMPT константа
├── routers/
│   ├── __init__.py
│   ├── auth.py                 # /auth/login, /auth/me, seed_users()
│   ├── contours.py             # CRUD /contours + /contours/{id}/artifacts
│   ├── chat.py                 # POST /chat/{contour_id} SSE
│   └── export.py               # POST /contours/{id}/export, GET /files/{id}
└── services/
    ├── __init__.py
    ├── llm.py                  # AsyncOpenAI→z.ai, TOOLS schema, stream_chat() generator
    ├── tools.py                # _execute_tool() dispatcher + handlers upsert_*/delete_*/set_*
    └── excel_generator.py      # build_xlsx(contour) → path
Dockerfile
requirements.txt
.env                             # скопировано из search-assistant (ZAI_API_KEY) + свои JWT/DB
.env.example
```

### Frontend — `02_src/apps/okr-assistant/frontend/`

```
src/
├── main.tsx                    # BrowserRouter
├── App.tsx                     # Routes + ProtectedRoute
├── index.css                   # импорт design-system + глобали
├── design-system/
│   ├── tokens.css              # скопировано из прототипа colors_and_type.css
│   └── wordmark.svg
├── lib/
│   ├── api.ts                  # REST-клиент: login, contours, artifacts, export, sendMessageSSE
│   ├── sse.ts                  # общий SSE-reader: yields { event, data } из response.body
│   └── cn.ts                   # простой classnames helper
├── hooks/
│   ├── useAuth.ts              # JWT из localStorage, login/logout
│   ├── useContours.ts          # список контуров + CRUD
│   └── useContour.ts           # выборка одного контура + state артефактов/сообщений + SSE subscribe
├── types/
│   └── index.ts                # Contour, Artifact, Message, ArtifactKind, Phase
├── pages/
│   ├── LoginPage.tsx           # портирован из prototypes/screens/Login.jsx → TSX
│   ├── ContourListPage.tsx     # из prototypes/screens/ContourList.jsx
│   └── WorkspacePage.tsx       # из prototypes/screens/Workspace.jsx
├── components/
│   ├── primitives.tsx          # Button, IconButton, Badge, Input, Textarea — из prototypes/components/primitives.jsx
│   ├── PhaseStepper.tsx
│   ├── ChatPane.tsx            # SSE-стрим рендер, тулколл-индикатор
│   ├── ArtifactPanel.tsx       # контейнер табов + tab-indicator
│   ├── ContextTab.tsx
│   ├── TreeTab.tsx
│   ├── TableTab.tsx
│   ├── CadenceTab.tsx
│   ├── InitiativesTab.tsx
│   ├── ObjectiveCard.tsx
│   ├── KeyResultCard.tsx
│   ├── DetailDrawer.tsx
│   ├── NewContourModal.tsx
│   └── ExportModal.tsx
├── data/
│   └── dictionaries.ts         # PHASES, LEVELS, METRIC_TYPES, PREDEFINED_USERS — без seed-контура
index.html
package.json
tsconfig.json + tsconfig.app.json + tsconfig.node.json
vite.config.ts                   # proxy /api→backend:8000, alias @/→src
Dockerfile
nginx.conf                       # SPA + SSE-friendly /api proxy
```

Портирование прототипа:
- **Удаляем** `localStorage` persistence (STORAGE_KEY), `seedGrowthContour`, `seedList` (остаются только справочники в `data/dictionaries.ts`).
- **Заменяем** обращения к seed на API: `useContours()` для списка, `useContour(id)` для рабочего пространства.
- **Tweaks panel** — не портируем (инструмент Claude Design'а, в проде не нужен).
- **Меняем** `.jsx` → `.tsx`, добавляем типы.
- Сохраняем: структуру классов, CSS-переменные, все анимации, UX-поведение.

---

## 7. Итерации / задачи для субагентов

Каждая задача — deliverable одного субагента. Субагенту передаётся ссылка на этот план + его слайс. Волны выполняются параллельно где это безопасно.

### Wave 1 — scaffold (параллельно)

- **T1. Backend scaffold + модель + auth.**  
  Создать все файлы backend по §6 с рабочими: `config.py`, `database.py`, `models.py`, `schemas.py`, `auth.py`, `main.py`, `routers/auth.py`, `routers/contours.py` (CRUD без чата), `seed_users()` на 3 пользователя (`owner1/okr123`, `owner2/okr123`, `admin/admin123`). Подцепить `.env`. Заглушки для `routers/chat.py` и `routers/export.py` (возвращают 501). Запустить `uvicorn`, убедиться что `/health`, `/auth/login`, `/contours` отвечают.

- **T2. Frontend scaffold + API + auth + роутинг.**  
  Создать Vite+TS проект. Скопировать и адаптировать под свой backend: `lib/api.ts` (добавить contour/artifact endpoints), `lib/sse.ts`, `hooks/useAuth.ts`, `types/index.ts`, `App.tsx` с ProtectedRoute, `main.tsx`. Сверстать `LoginPage.tsx` на базе прототипа (Login.jsx, портированный в TSX под нашу design-system). Скопировать `design-system/tokens.css` из `01_projects/okr-assistant/02_design/prototypes/design-system/colors_and_type.css` и `wordmark.svg`. Проверить: vite dev → login через реальный backend T1 → редирект на пустой `/`.

- **T3. Методология — system prompt + tools schema.**  
  Написать `backend/app/prompts/okr_system.py` по §5 (детально, 120–200 строк, с примерами переформулировки initiative→outcome). Написать `backend/app/services/llm.py::TOOLS` — JSON-схемы всех tools из §4. Написать `backend/app/services/tools.py` со скелетами обработчиков (сигнатуры + TODO, единый вход `execute_tool(name, args, db, contour) -> (result_json, events)`). Реальную БД-логику — в T4.

### Wave 2 — core functionality (параллельно, зависит от Wave 1)

- **T4. Backend chat pipeline + tools + export.**  
  Реализовать в `services/llm.py` `stream_chat()` (как в search-assistant: AsyncOpenAI с z.ai base_url, yield `text_delta`/`tool_calls` итеративно). Реализовать `services/tools.py::execute_tool` полностью: для каждого tool — операции с `Artifact` таблицей, возврат объекта артефакта + список SSE-событий. Реализовать `routers/chat.py` (SSE endpoint с LLM-циклом max 5 tool-round'ов: получить user message → save в БД → запросить LLM → стримить delta + обработать tool_calls + эмитить artifact_upsert/phase_change → при отсутствии новых tool_calls завершить). Реализовать `routers/export.py` + `services/excel_generator.py` (3 листа: Tree — иерархия Obj→KR, Table — плоская, Cadence — план чекинов). Реальный ping к z.ai с простой репликой — критерий готовности.

- **T5. Frontend components + workspace + чат.**  
  Портировать все компоненты из `01_projects/okr-assistant/02_design/prototypes/components/*.jsx` и `screens/*.jsx` в TSX под `src/components` и `src/pages`. Убрать `STORAGE_KEY`/seed'ы. Подключить `useContour(id)` к `/api/contours/{id}` и SSE. В `ChatPane.tsx` — рендер стрима (для `message_delta`/`tool_call_start`/`tool_call_end`), автоскролл, индикаторы. В `ArtifactPanel.tsx` + табах — рендер реальных артефактов из state, обновление при `artifact_upsert`/`artifact_delete`. `TweaksPanel` не портируем. `NewContourModal` — вызывает POST /contours → навигация на workspace. `ExportModal` — вызывает POST /contours/{id}/export → GET /files/{file_id} → download trigger.

### Wave 3 — integration + deploy (последовательно)

- **T6. Интеграционный прогон в браузере.**  
  Запустить backend (`uvicorn`) и frontend (`vite`) локально. Chrome DevTools MCP: login как `owner1` → создать контур `{company, Q1 2026, "Рост MRR"}` → диалог (типовой сценарий: ответ на вопрос про миссию → ассистент должен вызвать `set_context` и `upsert_objective` → видеть апдейты в панели справа → привести initiative, проверить что ассистент переформулирует в outcome → довести до KR и cadence → экспорт xlsx). Снимать скриншоты каждого экрана + network log SSE. Фиксить баги по ходу.

- **T7. Docker + docker-compose + README + backlog.**  
  Dockerfile бэка (клонирован из search-assistant, скорректирован). Dockerfile фронта (multi-stage build + nginx). `nginx.conf` (SSE-friendly). `docker-compose.yml` (backend:8000, frontend:3000, именованные volumes для SQLite и экспортов). `README.md` в корне проекта (`01_projects/okr-assistant/README.md`) — как запустить. Обновить `backlog.md` — все задачи в статусе «Выполнена» с датами.

---

## 8. Критерии готовности POC

- [ ] Три предзаданных пользователя могут залогиниться через frontend.
- [ ] Можно создать контур, открыть workspace с пустым артефакт-пустым состоянием.
- [ ] Диалог с ассистентом идёт потоково через SSE, текст пишется токен-за-токеном.
- [ ] В ходе диалога ассистент вызывает `set_context` / `upsert_objective` / `upsert_key_result` / `upsert_cadence`, и артефакты появляются в соответствующих табах без перезагрузки страницы.
- [ ] Фаза контура меняется через `set_phase` и PhaseStepper в UI подсвечивает активную.
- [ ] Кейс «пользователь назвал initiative как KR»: ассистент распознаёт, предлагает outcome-формулировку, меняет KR при согласии.
- [ ] Экспорт xlsx: три листа (Tree, Table, Cadence), скачивается по кнопке.
- [ ] Перезагрузка страницы не теряет состояние (всё из SQLite).
- [ ] `docker-compose up --build` поднимает систему с нуля.

## 9. Риски / открытые вопросы

- **Rate limit / задержки z.ai на tool-calling loop.** Смягчается `max_tool_rounds=5` и timeout 120s в SSE queue (как в search-assistant).
- **Размер system_prompt.** OKR методология — объёмная. Следим, чтобы < 4к токенов, иначе режем примеры.
- **Конфликт одновременных tool-call edit'ов от LLM и пользовательских inline-edit'ов (если добавим).** В POC inline-edit артефактов с клиента оставляем только как локальный state; персистится только через LLM-tool'ы или через отдельный PATCH endpoint в пост-POC.
- **SSE через nginx.** Не забыть `proxy_buffering off` и `proxy_read_timeout 300s` (копируем из search-assistant nginx.conf).
