# Cowork Assistant — Architecture Overview

**Статус:** черновик для согласования (инкремент 1, «Home canvas живой»)
**Автор:** Tech Lead
**Дата:** 2026-04-19

## 1. Цель инкремента 1

Продемонстрировать end-to-end: визуальный прототип Home canvas → настоящий чат с z.ai → чтение списка проектов из файловой системы → открытие папки в Проводнике. Один экран, один пользователь, один ноутбук.

**Не входит в инкремент 1** (не MVP-0 целиком — это уже отдельные инкременты):
- Tauri-упаковка (пока браузер + Vite dev server)
- Запуск Claude Code сессий через Warp
- External Context UI (ручная регистрация ссылок)
- Continuity-агент (заметки статичны из конфига)
- Zoom-in в Domain canvas (только Home overview + focus-state по панели)
- Манифесты `.cowork/` на диске (чат пока в localStorage)
- Skills-реестр и bootstrap-скилы
- Декларативный GenUI (Tool UI от `@assistant-ui/react`)
- git-статусы (по концепции их и не показываем в UI)

## 2. Стек

**Frontend**
- React 19 + TypeScript + Vite (dev server на `localhost:5173`)
- Перенос прототипа `02_design/prototypes/main-assistant/project/` как есть:
  - `colors_and_type.css` → без изменений
  - `panels.jsx` → `panels.tsx`, типизировано
  - `app.jsx` → `App.tsx`, bento-layout + FLIP сохраняем 1:1
  - `fixtures.js` → убирается; данные приходят с бэкенда
- `@assistant-ui/react` подключаем только там, где уже реально нужно (streaming-чат); базовые компоненты берём как есть, без глубокой кастомизации.
- Для состояния — обычный React state + localStorage (без Zustand/Redux); чат-история per-domain.

**Backend**
- Python 3.12 + FastAPI + uvicorn (dev server на `localhost:8000`)
- `httpx` для HTTP к z.ai (streaming SSE).
- `python-dotenv` для `.env`.
- Никаких БД, никакого auth, никакого Docker в инкременте 1.

**LLM**
- z.ai OpenAI-совместимый endpoint: `https://api.z.ai/api/coding/paas/v4/`
- Модель первичная: `glm-4.6` (проверено в search-assistant). Если в концепте указан `glm-5.1` как цель — пробуем его как primary, fallback на `glm-4.6`; конкретика уточнится при первой проверке `.env`.
- Точка переиспользования: `search-assistant/backend/services/llm.py` — адаптер к z.ai со streaming и tool-loop. Портируем/копируем с минимальной адаптацией под domain-centric контракт.

## 3. Структура репозитория

```
02_src/apps/cowork-assistant/
├── backend/
│   ├── pyproject.toml
│   ├── .env.example
│   ├── .env                    # gitignored, копируем из search-assistant
│   ├── cowork.config.json      # список workspace root'ов + overrides доменов
│   └── app/
│       ├── main.py             # FastAPI app + CORS + routes
│       ├── settings.py         # загрузка .env и config
│       ├── services/
│       │   ├── llm.py          # z.ai adapter (портирован из search-assistant)
│       │   ├── domains.py      # сканирование workspace, сборка доменов
│       │   └── os_shell.py     # open-folder (explorer.exe / xdg-open / open)
│       └── api/
│           ├── domains.py      # GET /api/domains
│           ├── chat.py         # POST /api/chat/{domain_id} (SSE)
│           └── shell.py        # POST /api/shell/open-folder
└── frontend/
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts
    ├── index.html
    ├── public/
    │   ├── fonts/              # копия из прототипа
    │   └── icons/              # копия из прототипа
    └── src/
        ├── main.tsx
        ├── App.tsx             # bento + FLIP (порт app.jsx)
        ├── styles/
        │   └── colors_and_type.css   # без изменений
        ├── components/
        │   ├── panels/         # ProjectPanel, GroupPanel, GlobalPanel, SketchPanels
        │   ├── chat/           # MessageList, ChatInput, streaming-хук
        │   └── primitives/     # Icon, ContinuityNote, MicroInput, ResourceRow
        ├── hooks/
        │   ├── useFLIP.ts
        │   └── useChat.ts      # SSE-подписка + localStorage
        ├── api/
        │   └── client.ts       # типизированный fetch + SSE reader
        └── types/
            └── domain.ts       # shape, общий с бэкендом
```

**Документы/дизайн** остаются в `01_projects/cowork-assistant/` (архитектура, спеки, дизайн-прототип, задачи, бэклог). Код — в `02_src/apps/cowork-assistant/`.

## 4. Данные (contract)

TypeScript (frontend) = Pydantic (backend) 1:1.

```typescript
type DomainKind = 'global' | 'group' | 'project' | 'sketch';

interface FolderChip {
  label: string;   // "D:\_workspace\economic-magazine"
  path: string;    // real path для open-folder
  kind: 'code' | 'docs' | 'other';
}

interface Domain {
  id: string;                    // slug, уникальный
  kind: DomainKind;
  name: string;
  continuity: string;            // статично из конфига, 1-3 строки
  paths: FolderChip[];           // чипы-папки (реальные)
  github?: string;               // URL (no-op клик в инкременте 1: открывает в браузере)
  deploys?: { label: string; url: string }[];
  sessions?: string[];           // для отображения кнопок, no-op клик в инкременте 1
  sessionShared?: string;        // для group-домена
  stale?: boolean;
  children?: Domain[];           // только для kind=group
  subtitle?: string;             // для kind=sketch
  items?: unknown[];             // для sketch: список сигналов / коммуникаций
}

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  ts?: number;                   // unix ms
}
```

**Конфиг** (`backend/cowork.config.json`) — единственный источник правды для фикстурной части:

```json
{
  "workspaces": ["D:\\_workspace"],
  "domains": [
    {
      "id": "global-assistant",
      "kind": "global",
      "name": "Global Assistant",
      "continuity": "...",
      "systemPrompt": "..."
    },
    {
      "id": "economic-magazine",
      "kind": "project",
      "name": "economic-magazine",
      "continuity": "...",
      "paths": [
        { "label": "D:\\_workspace\\economic-magazine", "path": "D:\\_workspace\\economic-magazine", "kind": "code" }
      ],
      "github": "https://github.com/Dieugene/economic-magazine",
      "systemPrompt": "Ты — ассистент проекта economic-magazine. ..."
    },
    {
      "id": "ai-assistants",
      "kind": "group",
      "name": "ai-assistants",
      "children": [ /* под-домены по списку папок в 02_src/apps/ */ ],
      "systemPrompt": "..."
    }
  ]
}
```

В инкременте 1 конфиг собирается вручную по fixture из прототипа. Автоматическое сканирование `D:\_workspace\*` как «любая папка — домен» — отдельным инкрементом (это уже затрагивает bootstrap-скилы).

## 5. API

Все эндпоинты без auth (single-user localhost).

### `GET /api/domains`
Возвращает `Domain[]` из конфига. Никакой магии — просто отдать, что загружено.

### `POST /api/chat/{domain_id}`
**Body:** `{ messages: ChatMessage[] }` (полная история диалога, фронт ведёт state).
**Response:** `text/event-stream` (SSE).

События:
- `delta` — `{ "text": "...фрагмент..." }`
- `done` — `{}`
- `error` — `{ "message": "..." }`

Система: берём `systemPrompt` домена из конфига, склеиваем с messages, зовём `services/llm.py`. Никаких tools в инкременте 1 — просто текстовый стрим.

### `POST /api/shell/open-folder`
**Body:** `{ path: string }`
**Response:** `{ ok: true }` или 400.

Валидация: `path` должен начинаться с одного из `workspaces` из конфига (защита от произвольного пути). На Windows — `subprocess.Popen(["explorer.exe", path])`. Кроссплатформенность — потом.

## 6. Поток данных

```
[браузер]
  ├── GET /api/domains                   → Domain[] отрисовываются в bento
  ├── клик по focus-tile                 → FLIP-переход в local state
  ├── ввод в ChatInput → POST /api/chat/<id> (SSE)
  │                                       ← delta … delta … done
  │   → сообщения добавляются в messages[domain_id] в React state
  │   → при unmount / blur — dump в localStorage["cowork.chat."+id]
  └── клик по folder-chip → POST /api/shell/open-folder { path }
```

Чат-история на старте восстанавливается из localStorage. Никакой серверной персистентности в инкременте 1.

## 7. Обработка ошибок

- **z.ai недоступен / rate limit** → событие SSE `error`, фронт показывает системное сообщение «не удалось получить ответ, попробуй ещё раз» + retry-кнопку в последней реплике.
- **open-folder провал** (папки нет, нет прав) → 400, фронт показывает toast.
- **Конфиг битый** → сервер при старте ругается с явной диагностикой (pydantic validation) и не поднимается; фронт при пустом `/api/domains` показывает заглушку.

## 8. Тестирование

- **z.ai — боевое.** Никаких моков. Ключ из `.env` (копия из search-assistant).
- **Chrome DevTools MCP** — для прогонов UI: открываем `http://localhost:5173`, делаем скриншоты, кликаем, отправляем реплики, сверяем стриминг.
- **Ручная проверка путей:** real paths из моей машины (`D:\_workspace\...`).
- **Unit-тесты бэкенда** (pytest) — только для `services/domains.py` (парсинг конфига) и `services/os_shell.py` (валидация path). `llm.py` уже проверен в search-assistant.

## 9. Безопасность (минимум для инкремента 1)

- `.env` в `.gitignore`; никогда не коммитим z.ai ключ.
- `open-folder` валидирует путь против whitelist workspaces.
- CORS разрешён только для `localhost:5173`.
- Всё крутится на localhost; нет внешней экспозиции.

## 10. Границы с последующими инкрементами

| Инкремент | Что добавляется |
|---|---|
| 1 (текущий) | Home canvas + z.ai чат + folder-chips + localStorage |
| 2 | Чат на диск: `.cowork/dialogues/<id>.md`, восстановление при старте |
| 3 | Запуск Claude Code через Warp: кнопки-сессии перестают быть no-op |
| 4 | Continuity-агент: LLM сам обновляет continuity на основе содержимого проекта |
| 5 | External Context UI: ручная регистрация ссылок/session IDs |
| 6 | Zoom-in Domain canvas: полный экран домена с собственным bento |
| 7 | Tauri-упаковка: тот же фронт+бэк в десктопном shell |
| 8+ | Skills-реестр, bootstrap, декларативный GenUI, ... |

---

*Конец документа.*
