# Cowork Assistant — Implementation Plan (Increment 1)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship increment 1 («Home canvas живой»): визуальный прототип Home canvas работает как настоящее Vite+React+TS-приложение, данные о доменах отдаёт Python FastAPI-бэкенд, чаты Global Assistant и проектных ассистентов идут через реальный streaming-вызов z.ai, чипы-папки открывают проводник. Без моков LLM, без Tauri пока, без Claude Code launcher.

**Architecture:** Frontend (React 19 + TS + Vite, порт прототипа `02_design/prototypes/main-assistant/project/`) ↔ Backend (Python 3.12 + FastAPI, `services/llm.py` портирован из `search-assistant`) ↔ z.ai (`https://api.z.ai/api/coding/paas/v4/`). Чат-история — в `localStorage` по ключу `cowork.chat.<domain_id>`. Открытие папки — `POST /api/shell/open-folder` → `subprocess.Popen(["explorer.exe", path])`.

**Tech Stack:** React 19, TypeScript 5.7, Vite 6, `@assistant-ui/react` не используем в инкременте 1 (делаем свой тонкий чат на ~60 строк). Python 3.12, FastAPI, uvicorn, `openai` SDK (для z.ai OpenAI-совместимого endpoint), pydantic v2, pydantic-settings, `python-dotenv`. Для тестов — pytest (только бэкенд), chrome-devtools MCP (визуальная проверка UI + streaming).

**Верификация:** реальные вызовы z.ai (ключ из `search-assistant/.env`), никаких моков LLM. Браузерные прогоны через chrome-devtools MCP с скриншотами состояний (overview / focus-economic / focus-ai) + активный стриминг в чат.

**Источник истины для данных инкремента 1:** `01_projects/cowork-assistant/02_design/prototypes/main-assistant/project/fixtures.js` — список доменов, continuity-заметки, под-домены для `ai-assistants`. Данные переносятся в `backend/cowork.config.json` (форматом JSON, не JS).

---

## Предварительные условия

- Рабочий каталог: `D:\_workspace\ai-assistants`
- Python 3.12 установлен (`python --version`)
- Node.js 20+ установлен (`node --version`)
- Свободные порты: 5173 (Vite), 8000 (FastAPI)

---

## Task 0: Pre-flight — проверить ключ z.ai

**Files:**
- Read: `D:\_workspace\ai-assistants\02_src\apps\search-assistant\.env` (не коммитим, не выводим содержимое в чат, только проверяем наличие `ZAI_API_KEY`)

- [ ] **Step 1: Проверить, что в search-assistant/.env есть ZAI_API_KEY**

Run:
```bash
grep -c "^ZAI_API_KEY=" "D:/_workspace/ai-assistants/02_src/apps/search-assistant/.env"
```

Expected: `1` (найдена ровно одна строка с ключом).

- [ ] **Step 2: Прогреть z.ai малым запросом, чтобы убедиться, что ключ рабочий**

Run (из `02_src/apps/search-assistant/backend/` с активированным `venv`):
```bash
cd "D:/_workspace/ai-assistants/02_src/apps/search-assistant/backend" && python -c "
import asyncio
from app.services.llm import single_chat
print(asyncio.run(single_chat([{'role':'user','content':'скажи привет одним словом'}])))
"
```

Expected: z.ai возвращает какое-то слово-приветствие. Если ошибка «Insufficient balance» (1113) — ОСТАНОВИТЬСЯ и спросить пользователя. Пользователь заявил, что ключ рабочий; если не так — это блокер.

- [ ] **Step 3: Закоммитить не нужно (ничего не поменяли)**

---

## Task 1: Scaffolding — создать структуру проекта

**Files:**
- Create: `02_src/apps/cowork-assistant/.gitignore`
- Create: `02_src/apps/cowork-assistant/README.md`
- Create: `02_src/apps/cowork-assistant/backend/pyproject.toml`
- Create: `02_src/apps/cowork-assistant/backend/.env.example`
- Create: `02_src/apps/cowork-assistant/backend/app/__init__.py`
- Create: `02_src/apps/cowork-assistant/backend/app/services/__init__.py`
- Create: `02_src/apps/cowork-assistant/backend/app/api/__init__.py`
- Create: `02_src/apps/cowork-assistant/backend/tests/__init__.py`
- Create: `02_src/apps/cowork-assistant/frontend/package.json`
- Create: `02_src/apps/cowork-assistant/frontend/tsconfig.json`
- Create: `02_src/apps/cowork-assistant/frontend/tsconfig.node.json`
- Create: `02_src/apps/cowork-assistant/frontend/vite.config.ts`
- Create: `02_src/apps/cowork-assistant/frontend/index.html`
- Create: `02_src/apps/cowork-assistant/frontend/src/main.tsx`
- Create: `02_src/apps/cowork-assistant/frontend/src/App.tsx` (заглушка)

- [ ] **Step 1: Создать `.gitignore` в корне приложения**

```gitignore
# Python
__pycache__/
*.py[cod]
*.egg-info/
.venv/
venv/
.env
.pytest_cache/

# Node
node_modules/
dist/
dist-ssr/
*.local

# Editor
.vscode/
.idea/
.DS_Store

# Local state
*.log
```

- [ ] **Step 2: Создать `backend/pyproject.toml`**

```toml
[project]
name = "cowork-assistant-backend"
version = "0.1.0"
description = "Backend for cowork-assistant — domains registry, z.ai chat proxy, OS shell bridge"
requires-python = ">=3.12"
dependencies = [
    "fastapi>=0.115",
    "uvicorn[standard]>=0.32",
    "pydantic>=2.9",
    "pydantic-settings>=2.6",
    "python-dotenv>=1.0",
    "openai>=1.54",
    "httpx>=0.28",
    "sse-starlette>=2.1",
]

[project.optional-dependencies]
dev = [
    "pytest>=8.3",
    "pytest-asyncio>=0.24",
    "ruff>=0.8",
]

[tool.pytest.ini_options]
asyncio_mode = "auto"
testpaths = ["tests"]

[tool.ruff]
line-length = 110
target-version = "py312"

[build-system]
requires = ["setuptools>=68"]
build-backend = "setuptools.build_meta"

[tool.setuptools.packages.find]
where = ["."]
include = ["app*"]
```

- [ ] **Step 3: Создать `backend/.env.example`**

```env
# z.ai API (GLM, coding plan) — https://open.z.ai
ZAI_API_KEY=your_zai_api_key_here

# Optional: override default model
# ZAI_MODEL=glm-5.1
# ZAI_MODEL_FALLBACK=glm-4.7
```

- [ ] **Step 4: Создать все `__init__.py`-файлы**

Все четыре — пустые файлы:
- `backend/app/__init__.py`
- `backend/app/services/__init__.py`
- `backend/app/api/__init__.py`
- `backend/tests/__init__.py`

- [ ] **Step 5: Создать `frontend/package.json`**

```json
{
  "name": "cowork-assistant-frontend",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "preview": "vite preview",
    "typecheck": "tsc -b --noEmit"
  },
  "dependencies": {
    "react": "^19.0.0",
    "react-dom": "^19.0.0"
  },
  "devDependencies": {
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "@vitejs/plugin-react": "^4.3.4",
    "typescript": "^5.7.3",
    "vite": "^6.0.7"
  }
}
```

- [ ] **Step 6: Создать `frontend/tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "useDefineForClassFields": true,
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": false,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "moduleDetection": "force",
    "noEmit": true,
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "baseUrl": ".",
    "paths": { "@/*": ["src/*"] }
  },
  "include": ["src"],
  "references": [{ "path": "./tsconfig.node.json" }]
}
```

- [ ] **Step 7: Создать `frontend/tsconfig.node.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2023"],
    "module": "ESNext",
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "allowSyntheticDefaultImports": true,
    "strict": true,
    "noEmit": true
  },
  "include": ["vite.config.ts"]
}
```

- [ ] **Step 8: Создать `frontend/vite.config.ts`**

```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: false,
      },
    },
  },
});
```

- [ ] **Step 9: Создать `frontend/index.html`**

```html
<!doctype html>
<html lang="ru">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Cowork — Home canvas</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

- [ ] **Step 10: Создать `frontend/src/main.tsx`**

```tsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
```

- [ ] **Step 11: Создать заглушку `frontend/src/App.tsx`**

```tsx
export default function App() {
  return <div style={{ padding: 20, fontFamily: 'sans-serif' }}>cowork-assistant — scaffold OK</div>;
}
```

- [ ] **Step 12: Установить зависимости и убедиться, что всё запускается**

Backend:
```bash
cd "D:/_workspace/ai-assistants/02_src/apps/cowork-assistant/backend" && python -m venv venv && venv/Scripts/python.exe -m pip install -e ".[dev]"
```

Expected: установка завершается без ошибок.

Frontend:
```bash
cd "D:/_workspace/ai-assistants/02_src/apps/cowork-assistant/frontend" && npm install
```

Expected: `node_modules/` создана, `package-lock.json` появился.

TypeScript smoke:
```bash
cd "D:/_workspace/ai-assistants/02_src/apps/cowork-assistant/frontend" && npm run typecheck
```

Expected: 0 ошибок.

- [ ] **Step 13: README.md (минимальный)**

Create `02_src/apps/cowork-assistant/README.md`:

```markdown
# cowork-assistant

Локальный desktop-ассистент: Home canvas с панелями-доменами, чат через z.ai, чтение папок `D:\_workspace\`.

## Dev

Backend (localhost:8000):
```
cd backend && venv/Scripts/python.exe -m uvicorn app.main:app --reload
```

Frontend (localhost:5173):
```
cd frontend && npm run dev
```

`.env` копируется из `../search-assistant/.env` — нужны только `ZAI_API_KEY`.
```

- [ ] **Step 14: Commit**

```bash
cd "D:/_workspace/ai-assistants" && git add 02_src/apps/cowork-assistant && git commit -m "feat(cowork-assistant): scaffold backend + frontend structure"
```

---

## Task 2: Backend — config & settings

**Files:**
- Create: `02_src/apps/cowork-assistant/backend/app/settings.py`
- Create: `02_src/apps/cowork-assistant/backend/cowork.config.json`
- Create: `02_src/apps/cowork-assistant/backend/app/services/config_loader.py`
- Test: `02_src/apps/cowork-assistant/backend/tests/test_config_loader.py`
- Copy: `02_src/apps/search-assistant/.env` → `02_src/apps/cowork-assistant/backend/.env` (только `ZAI_API_KEY`, остальные строки удалить)

- [ ] **Step 1: Создать `backend/app/settings.py`**

```python
from __future__ import annotations

from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

_BACKEND_DIR = Path(__file__).resolve().parent.parent
_ENV_FILE = _BACKEND_DIR / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(_ENV_FILE),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    ZAI_API_KEY: str = ""
    ZAI_MODEL: str = "glm-5.1"
    ZAI_MODEL_FALLBACK: str = "glm-4.7"
    CONFIG_PATH: str = str(_BACKEND_DIR / "cowork.config.json")
    CORS_ORIGIN: str = "http://localhost:5173"


settings = Settings()
```

- [ ] **Step 2: Создать `backend/cowork.config.json`**

Данные соответствуют `fixtures.js` из прототипа. Скопировать 1:1, sessions и под-домены сохранены, continuity-тексты на русском сохранены.

```json
{
  "workspaces": ["D:\\_workspace"],
  "domains": [
    {
      "id": "global-assistant",
      "kind": "global",
      "name": "Global Assistant",
      "continuity": "За тобой три хвоста: fixture для cowork-assistant в фокусе, backlog.txt в economic-magazine не разобран, team-assistant стоит восьмую неделю.",
      "systemPrompt": "Ты — Global Assistant пользователя Евгения. Ты видишь все его проекты как домены. Отвечай кратко, по делу, не строй стены текста. Русский язык основной."
    },
    {
      "id": "ai-assistants",
      "kind": "group",
      "name": "ai-assistants",
      "continuity": "Монорепо ассистентов. Сейчас активен cowork-assistant — собираем прототип. В search-assistant ждёт публикация образа в ghcr.io.",
      "paths": [
        { "label": "D:\\_workspace\\ai-assistants", "path": "D:\\_workspace\\ai-assistants", "kind": "code" }
      ],
      "github": "https://github.com/Dieugene/ai-assistants",
      "sessionShared": "cowork-design",
      "systemPrompt": "Ты — ассистент монорепо ai-assistants. В нём лежат суб-проекты: cowork-assistant, search-assistant, listing-assistant, assistant-core. Отвечай в контексте всего монорепо.",
      "children": [
        {
          "id": "cowork-assistant",
          "name": "cowork-assistant",
          "continuity": "Прототип в Claude Design — пересобираем по spec v2. Fixture готов, осталось связать домены.",
          "session": "cowork-design",
          "branch": "main",
          "paths": [{ "label": "01_projects/cowork-assistant", "path": "D:\\_workspace\\ai-assistants\\01_projects\\cowork-assistant", "kind": "code" }],
          "github": "ai-assistants/01_projects/cowork-assistant"
        },
        {
          "id": "search-assistant",
          "name": "search-assistant",
          "continuity": "Backend + frontend разложены по плану, deploy-конфиг лежит. Висит релиз Docker-образа в ghcr.io.",
          "session": null,
          "branch": "main",
          "paths": [{ "label": "02_src/apps/search-assistant", "path": "D:\\_workspace\\ai-assistants\\02_src\\apps\\search-assistant", "kind": "code" }],
          "github": "ai-assistants/02_src/apps/search-assistant"
        },
        {
          "id": "listing-assistant",
          "name": "listing-assistant",
          "continuity": "Скелет поверх assistant-core. Ждёт пока в deep-research-listing устаканится интерфейс.",
          "session": null,
          "branch": "main",
          "paths": [{ "label": "02_src/apps/listing-assistant", "path": "D:\\_workspace\\ai-assistants\\02_src\\apps\\listing-assistant", "kind": "code" }]
        },
        {
          "id": "assistant-core",
          "name": "assistant-core",
          "continuity": "Общий пакет. Стабилен, трогаем только когда апстрим ассистентов требует.",
          "session": null,
          "branch": "main",
          "paths": [{ "label": "02_src/packages/assistant-core", "path": "D:\\_workspace\\ai-assistants\\02_src\\packages\\assistant-core", "kind": "code" }]
        }
      ]
    },
    {
      "id": "economic-magazine",
      "kind": "project",
      "name": "economic-magazine",
      "continuity": "Работали над API spec — убрали lang, Reference.id. Остались правки Reference после merge + разобрать backlog.txt и tmp/.",
      "paths": [
        { "label": "D:\\_workspace\\economic-magazine", "path": "D:\\_workspace\\economic-magazine", "kind": "code" },
        { "label": "D:\\_storage\\039_elib", "path": "D:\\_storage\\039_elib", "kind": "docs" }
      ],
      "github": "https://github.com/Dieugene/economic-magazine",
      "deploys": [{ "label": "vtei.ru", "url": "https://vtei.ru" }],
      "sessions": ["vte-api-spec"],
      "systemPrompt": "Ты — ассистент проекта economic-magazine. Проект про научный журнал: API spec, backend, публикации. Русский основной."
    },
    {
      "id": "graph-parsing-714",
      "kind": "project",
      "name": "graph-parsing-714",
      "continuity": "Собрали план, спеки pipeline и конфигуратора. В корне висят .env, egg-info, pandoc installer — просились в .gitignore.",
      "paths": [{ "label": "D:\\_workspace\\graph-parsing-714", "path": "D:\\_workspace\\graph-parsing-714", "kind": "code" }],
      "github": "https://github.com/Dieugene/graph-parsing-714",
      "sessions": ["714-pipeline"],
      "systemPrompt": "Ты — ассистент проекта graph-parsing-714 (ЦБ 714-П, парсинг нормативки в граф). Отвечай в контексте проекта."
    },
    {
      "id": "deep-research-listing",
      "kind": "project",
      "name": "deep-research-listing",
      "continuity": "Tasks 006–014 закрыли — интерфейс переделан, pipeline расширен, институциональные метрики добавлены. 47 юрисдикций × 65 бирж.",
      "paths": [{ "label": "D:\\_workspace\\deep-research-listing", "path": "D:\\_workspace\\deep-research-listing", "kind": "code" }],
      "github": "https://github.com/Dieugene/deep-research-listing",
      "sessions": ["listing-interface"],
      "systemPrompt": "Ты — ассистент проекта deep-research-listing. Тема: исследование 47 юрисдикций и 65 бирж по листингу. Русский основной."
    },
    {
      "id": "graph-parsing-706",
      "kind": "project",
      "name": "graph-parsing-706",
      "continuity": "Стадия спек. Черновики formalization / law_crossref / diagnostics разложены по файлам — нужно свести в единый SPEC.md и закоммитить.",
      "paths": [{ "label": "D:\\_workspace\\graph-parsing-706", "path": "D:\\_workspace\\graph-parsing-706", "kind": "code" }],
      "sessions": ["706-specs"],
      "systemPrompt": "Ты — ассистент проекта graph-parsing-706 (ЦБ 706-П). Сейчас работаем над спеками. Русский основной."
    },
    {
      "id": "team-assistant",
      "kind": "project",
      "name": "team-assistant",
      "stale": true,
      "continuity": "Итерация 2 начата и не закрыта — 10 изменённых файлов в core/, dialogue/, event_bus/. Ждёт решения: добить или откатить.",
      "paths": [{ "label": "D:\\_workspace\\team-assistant", "path": "D:\\_workspace\\team-assistant", "kind": "code" }],
      "sessions": ["team-iter2"],
      "systemPrompt": "Ты — ассистент проекта team-assistant. Проект застрял на середине итерации 2. Русский основной."
    },
    {
      "id": "infopole",
      "kind": "sketch",
      "name": "Инфополе",
      "subtitle": "домен · 3 сигнала",
      "continuity": "Три вещи, которые могут быть тебе интересны — про container queries, bin-packing и FLIP.",
      "items": [
        "CSS Container Queries добрались до всех движков — можно выкинуть window resize observers.",
        "Packery 3.0 — новые эвристики bin-packing для разноразмерных карточек.",
        "Новая статья про FLIP от Paul Lewis: где он ломается и как чинить."
      ]
    },
    {
      "id": "communications",
      "kind": "sketch",
      "name": "Коммуникации",
      "subtitle": "домен · 2 сообщения",
      "continuity": "Два сообщения релевантны твоим проектам. Остальное — фон.",
      "items": [
        { "channel": "Telegram", "who": "Алексей Л.", "gist": "про API economic-magazine — видел changelog?", "match": "economic-magazine" },
        { "channel": "Почта", "who": "ЦБ / Департамент", "gist": "уточнение по 714-П D07", "match": "graph-parsing-714" }
      ]
    }
  ]
}
```

- [ ] **Step 3: Создать `backend/app/services/config_loader.py`**

```python
from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from pydantic import BaseModel, Field


class FolderChip(BaseModel):
    label: str
    path: str
    kind: str = "code"


class Deploy(BaseModel):
    label: str
    url: str


class SubDomain(BaseModel):
    id: str
    name: str
    continuity: str = ""
    session: str | None = None
    branch: str | None = None
    paths: list[FolderChip] = Field(default_factory=list)
    github: str | None = None


class CommItem(BaseModel):
    channel: str
    who: str
    gist: str
    match: str


class Domain(BaseModel):
    id: str
    kind: str  # 'global' | 'group' | 'project' | 'sketch'
    name: str
    continuity: str = ""
    systemPrompt: str | None = None
    paths: list[FolderChip] = Field(default_factory=list)
    github: str | None = None
    deploys: list[Deploy] = Field(default_factory=list)
    sessions: list[str] = Field(default_factory=list)
    sessionShared: str | None = None
    stale: bool = False
    children: list[SubDomain] = Field(default_factory=list)
    subtitle: str | None = None
    items: list[Any] = Field(default_factory=list)


class CoworkConfig(BaseModel):
    workspaces: list[str]
    domains: list[Domain]


def load_config(path: str | Path) -> CoworkConfig:
    """Load and validate cowork.config.json."""
    raw = json.loads(Path(path).read_text(encoding="utf-8"))
    return CoworkConfig.model_validate(raw)
```

- [ ] **Step 4: Write failing test `backend/tests/test_config_loader.py`**

```python
from pathlib import Path

import pytest

from app.services.config_loader import CoworkConfig, load_config

_BACKEND_DIR = Path(__file__).resolve().parent.parent
_CONFIG = _BACKEND_DIR / "cowork.config.json"


def test_config_loads():
    cfg = load_config(_CONFIG)
    assert isinstance(cfg, CoworkConfig)
    assert len(cfg.domains) >= 7
    assert cfg.workspaces == ["D:\\_workspace"]


def test_global_assistant_present():
    cfg = load_config(_CONFIG)
    ids = [d.id for d in cfg.domains]
    assert "global-assistant" in ids


def test_ai_assistants_has_children():
    cfg = load_config(_CONFIG)
    ai = next(d for d in cfg.domains if d.id == "ai-assistants")
    assert ai.kind == "group"
    assert len(ai.children) >= 3
    assert all(ch.id for ch in ai.children)


def test_project_has_system_prompt():
    cfg = load_config(_CONFIG)
    em = next(d for d in cfg.domains if d.id == "economic-magazine")
    assert em.systemPrompt
    assert "economic-magazine" in em.systemPrompt.lower()


def test_sketch_items_parsed():
    cfg = load_config(_CONFIG)
    comm = next(d for d in cfg.domains if d.id == "communications")
    assert comm.kind == "sketch"
    assert len(comm.items) == 2
```

- [ ] **Step 5: Run tests to verify they pass**

Run:
```bash
cd "D:/_workspace/ai-assistants/02_src/apps/cowork-assistant/backend" && venv/Scripts/python.exe -m pytest tests/test_config_loader.py -v
```

Expected: 5 passed.

- [ ] **Step 6: Скопировать `.env` из search-assistant**

Run:
```bash
cd "D:/_workspace/ai-assistants" && grep "^ZAI_API_KEY=" "02_src/apps/search-assistant/.env" > "02_src/apps/cowork-assistant/backend/.env"
```

Verify (не выводи значение в чат!):
```bash
grep -c "^ZAI_API_KEY=" "D:/_workspace/ai-assistants/02_src/apps/cowork-assistant/backend/.env"
```

Expected: `1`.

- [ ] **Step 7: Commit**

```bash
cd "D:/_workspace/ai-assistants" && git add 02_src/apps/cowork-assistant/backend/app/settings.py 02_src/apps/cowork-assistant/backend/app/services/config_loader.py 02_src/apps/cowork-assistant/backend/cowork.config.json 02_src/apps/cowork-assistant/backend/tests/test_config_loader.py && git commit -m "feat(cowork-assistant/backend): settings, config loader, cowork.config.json"
```

`.env` **НЕ** коммитим — он в `.gitignore`.

---

## Task 3: Backend — GET /api/domains

**Files:**
- Create: `02_src/apps/cowork-assistant/backend/app/api/domains.py`
- Create: `02_src/apps/cowork-assistant/backend/app/main.py`
- Test: `02_src/apps/cowork-assistant/backend/tests/test_domains_endpoint.py`

- [ ] **Step 1: Создать `backend/app/api/domains.py`**

```python
from __future__ import annotations

from fastapi import APIRouter, Depends

from app.services.config_loader import CoworkConfig, Domain, load_config
from app.settings import settings

router = APIRouter(prefix="/api", tags=["domains"])


def get_config() -> CoworkConfig:
    return load_config(settings.CONFIG_PATH)


@router.get("/domains", response_model=list[Domain])
def list_domains(cfg: CoworkConfig = Depends(get_config)) -> list[Domain]:
    return cfg.domains
```

- [ ] **Step 2: Создать `backend/app/main.py`**

```python
from __future__ import annotations

import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.domains import router as domains_router
from app.settings import settings

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

app = FastAPI(title="cowork-assistant backend", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.CORS_ORIGIN],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)

app.include_router(domains_router)


@app.get("/healthz")
def healthz() -> dict[str, str]:
    return {"status": "ok"}
```

- [ ] **Step 3: Write failing test `backend/tests/test_domains_endpoint.py`**

```python
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_healthz():
    r = client.get("/healthz")
    assert r.status_code == 200
    assert r.json() == {"status": "ok"}


def test_list_domains_returns_array():
    r = client.get("/api/domains")
    assert r.status_code == 200
    data = r.json()
    assert isinstance(data, list)
    assert len(data) >= 7


def test_list_domains_shape():
    r = client.get("/api/domains")
    data = r.json()
    ids = {d["id"] for d in data}
    assert "global-assistant" in ids
    assert "ai-assistants" in ids
    em = next(d for d in data if d["id"] == "economic-magazine")
    assert em["kind"] == "project"
    assert len(em["paths"]) == 2
    ai = next(d for d in data if d["id"] == "ai-assistants")
    assert len(ai["children"]) >= 3
```

- [ ] **Step 4: Run tests**

Run:
```bash
cd "D:/_workspace/ai-assistants/02_src/apps/cowork-assistant/backend" && venv/Scripts/python.exe -m pytest tests/test_domains_endpoint.py -v
```

Expected: 3 passed.

- [ ] **Step 5: Запустить dev-сервер и проверить вручную**

Run (в фоне):
```bash
cd "D:/_workspace/ai-assistants/02_src/apps/cowork-assistant/backend" && venv/Scripts/python.exe -m uvicorn app.main:app --reload --port 8000
```

Проверить:
```bash
curl http://localhost:8000/healthz
curl http://localhost:8000/api/domains | head -c 200
```

Expected: healthz возвращает `{"status":"ok"}`, `/api/domains` возвращает JSON-массив, начинающийся с `[{"id":"global-assistant"...`.

Остановить сервер.

- [ ] **Step 6: Commit**

```bash
cd "D:/_workspace/ai-assistants" && git add 02_src/apps/cowork-assistant/backend/app/api/domains.py 02_src/apps/cowork-assistant/backend/app/main.py 02_src/apps/cowork-assistant/backend/tests/test_domains_endpoint.py && git commit -m "feat(cowork-assistant/backend): GET /api/domains + health endpoint"
```

---

## Task 4: Backend — port llm.py, chat service

**Files:**
- Create: `02_src/apps/cowork-assistant/backend/app/services/llm.py`
- Create: `02_src/apps/cowork-assistant/backend/app/services/chat.py`
- Test: `02_src/apps/cowork-assistant/backend/tests/test_llm_integration.py` (реальный z.ai вызов)
- Reference: `02_src/apps/search-assistant/backend/app/services/llm.py`

- [ ] **Step 1: Создать `backend/app/services/llm.py`** (упрощённая версия без TOOLS)

```python
from __future__ import annotations

import logging
from typing import AsyncGenerator

from openai import AsyncOpenAI

from app.settings import settings

logger = logging.getLogger(__name__)

# z.ai OpenAI-compatible endpoint
client = AsyncOpenAI(
    api_key=settings.ZAI_API_KEY,
    base_url="https://api.z.ai/api/coding/paas/v4/",
)


async def stream_chat(messages: list[dict]) -> AsyncGenerator[dict, None]:
    """
    Stream chat completion from z.ai GLM.

    Yields dicts:
      {"type": "text_delta", "content": "chunk"}
      {"type": "done"}
      {"type": "error", "message": "..."}
    """
    target_model = settings.ZAI_MODEL
    fallback_model = settings.ZAI_MODEL_FALLBACK

    try:
        response = await client.chat.completions.create(
            model=target_model,
            messages=messages,
            stream=True,
            temperature=0.3,
        )
    except Exception as e:
        logger.warning("primary model %s failed: %s, falling back to %s", target_model, e, fallback_model)
        try:
            response = await client.chat.completions.create(
                model=fallback_model,
                messages=messages,
                stream=True,
                temperature=0.3,
            )
        except Exception as e2:
            yield {"type": "error", "message": f"LLM недоступен: {e2}"}
            return

    try:
        async for chunk in response:
            delta = chunk.choices[0].delta if chunk.choices else None
            if delta is None:
                continue
            if delta.content:
                yield {"type": "text_delta", "content": delta.content}
    except Exception as e:
        yield {"type": "error", "message": f"Стриминг прерван: {e}"}
        return

    yield {"type": "done"}
```

- [ ] **Step 2: Создать `backend/app/services/chat.py`**

```python
from __future__ import annotations

from typing import AsyncGenerator

from app.services.config_loader import Domain
from app.services.llm import stream_chat


async def stream_domain_chat(
    domain: Domain,
    user_messages: list[dict],
) -> AsyncGenerator[dict, None]:
    """
    Build system prompt from domain + forward to z.ai stream.
    `user_messages` — полная история диалога с фронта (role: user|assistant).
    """
    system_prompt = domain.systemPrompt or f"Ты — ассистент домена {domain.name}."
    messages = [{"role": "system", "content": system_prompt}, *user_messages]
    async for chunk in stream_chat(messages):
        yield chunk
```

- [ ] **Step 3: Write integration test `backend/tests/test_llm_integration.py`** (РЕАЛЬНЫЙ вызов z.ai, без моков)

```python
import asyncio

import pytest

from app.services.llm import stream_chat


@pytest.mark.asyncio
async def test_stream_chat_real_zai():
    """Boevoe: вызываем z.ai и ждём хотя бы один text_delta."""
    chunks: list[dict] = []
    async for c in stream_chat([
        {"role": "user", "content": "ответь одним словом: привет"},
    ]):
        chunks.append(c)
        if len(chunks) >= 50:
            break
    kinds = [c["type"] for c in chunks]
    assert "text_delta" in kinds, f"No text delta received: {chunks}"
    assert any(c["type"] == "done" or c["type"] == "error" for c in chunks)
```

- [ ] **Step 4: Run test** (сеть нужна; если упало — блокер с z.ai)

Run:
```bash
cd "D:/_workspace/ai-assistants/02_src/apps/cowork-assistant/backend" && venv/Scripts/python.exe -m pytest tests/test_llm_integration.py -v
```

Expected: 1 passed. Время выполнения 2-15 сек.

Если падает с 401/insufficient balance — СТОП, сообщить пользователю.

- [ ] **Step 5: Commit**

```bash
cd "D:/_workspace/ai-assistants" && git add 02_src/apps/cowork-assistant/backend/app/services/llm.py 02_src/apps/cowork-assistant/backend/app/services/chat.py 02_src/apps/cowork-assistant/backend/tests/test_llm_integration.py && git commit -m "feat(cowork-assistant/backend): z.ai LLM adapter + domain chat service"
```

---

## Task 5: Backend — POST /api/chat/{domain_id} (SSE)

**Files:**
- Create: `02_src/apps/cowork-assistant/backend/app/api/chat.py`
- Modify: `02_src/apps/cowork-assistant/backend/app/main.py` (подключить роутер)
- Test: `02_src/apps/cowork-assistant/backend/tests/test_chat_endpoint.py`

- [ ] **Step 1: Создать `backend/app/api/chat.py`**

```python
from __future__ import annotations

import json
import logging
from typing import AsyncGenerator

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from app.api.domains import get_config
from app.services.chat import stream_domain_chat
from app.services.config_loader import CoworkConfig, Domain

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/chat", tags=["chat"])


class ChatMessage(BaseModel):
    role: str  # 'user' | 'assistant'
    text: str


class ChatRequest(BaseModel):
    messages: list[ChatMessage]


def find_domain(domain_id: str, cfg: CoworkConfig) -> Domain:
    for d in cfg.domains:
        if d.id == domain_id:
            return d
    raise HTTPException(status_code=404, detail=f"Domain '{domain_id}' not found")


async def sse_stream(domain: Domain, messages: list[ChatMessage]) -> AsyncGenerator[bytes, None]:
    user_messages = [{"role": m.role, "content": m.text} for m in messages]
    async for chunk in stream_domain_chat(domain, user_messages):
        event_type = chunk.pop("type")
        payload = json.dumps(chunk, ensure_ascii=False)
        yield f"event: {event_type}\ndata: {payload}\n\n".encode("utf-8")


@router.post("/{domain_id}")
async def chat(
    domain_id: str,
    req: ChatRequest,
    cfg: CoworkConfig = Depends(get_config),
):
    domain = find_domain(domain_id, cfg)
    return StreamingResponse(
        sse_stream(domain, req.messages),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
```

- [ ] **Step 2: Подключить роутер в `backend/app/main.py`**

Modify `backend/app/main.py` — добавить import и include_router:

```python
from app.api.chat import router as chat_router
# ...
app.include_router(chat_router)
```

Полный файл после изменений:

```python
from __future__ import annotations

import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.chat import router as chat_router
from app.api.domains import router as domains_router
from app.settings import settings

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

app = FastAPI(title="cowork-assistant backend", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.CORS_ORIGIN],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)

app.include_router(domains_router)
app.include_router(chat_router)


@app.get("/healthz")
def healthz() -> dict[str, str]:
    return {"status": "ok"}
```

- [ ] **Step 3: Write integration test `backend/tests/test_chat_endpoint.py`**

```python
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_chat_unknown_domain_404():
    r = client.post(
        "/api/chat/nonexistent",
        json={"messages": [{"role": "user", "text": "hi"}]},
    )
    assert r.status_code == 404


def test_chat_known_domain_streams():
    """Реальный z.ai. Проверяем, что хотя бы один event: text_delta пришёл."""
    with client.stream(
        "POST",
        "/api/chat/global-assistant",
        json={"messages": [{"role": "user", "text": "ответь одним словом: привет"}]},
    ) as r:
        assert r.status_code == 200
        body = ""
        for chunk in r.iter_text():
            body += chunk
            if "event: done" in body or "event: error" in body:
                break
        assert "event: text_delta" in body, f"No text_delta in: {body[:500]}"
```

- [ ] **Step 4: Run tests**

Run:
```bash
cd "D:/_workspace/ai-assistants/02_src/apps/cowork-assistant/backend" && venv/Scripts/python.exe -m pytest tests/test_chat_endpoint.py -v
```

Expected: 2 passed.

- [ ] **Step 5: Проверка вручную через curl**

Запустить сервер:
```bash
cd "D:/_workspace/ai-assistants/02_src/apps/cowork-assistant/backend" && venv/Scripts/python.exe -m uvicorn app.main:app --reload --port 8000
```

В другом окне:
```bash
curl -N -X POST http://localhost:8000/api/chat/global-assistant -H "Content-Type: application/json" -d '{"messages":[{"role":"user","text":"привет одним словом"}]}'
```

Expected: видим поток строк `event: text_delta\ndata: {"content": "..."}` и в конце `event: done`.

Остановить сервер.

- [ ] **Step 6: Commit**

```bash
cd "D:/_workspace/ai-assistants" && git add 02_src/apps/cowork-assistant/backend/app/api/chat.py 02_src/apps/cowork-assistant/backend/app/main.py 02_src/apps/cowork-assistant/backend/tests/test_chat_endpoint.py && git commit -m "feat(cowork-assistant/backend): POST /api/chat/{domain_id} SSE streaming"
```

---

## Task 6: Backend — POST /api/shell/open-folder

**Files:**
- Create: `02_src/apps/cowork-assistant/backend/app/services/os_shell.py`
- Create: `02_src/apps/cowork-assistant/backend/app/api/shell.py`
- Modify: `02_src/apps/cowork-assistant/backend/app/main.py` (включить роутер)
- Test: `02_src/apps/cowork-assistant/backend/tests/test_shell.py`

- [ ] **Step 1: Создать `backend/app/services/os_shell.py`**

```python
from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

from app.services.config_loader import CoworkConfig


class UnsafePathError(ValueError):
    pass


def assert_path_allowed(path: str, cfg: CoworkConfig) -> Path:
    """
    Raise UnsafePathError, если путь:
      - не абсолютный
      - не является потомком ни одной из папок cfg.workspaces
      - не существует
    Возвращает нормализованный Path.
    """
    p = Path(path).resolve()
    if not p.exists():
        raise UnsafePathError(f"Path does not exist: {p}")
    if not p.is_dir():
        raise UnsafePathError(f"Path is not a directory: {p}")
    roots = [Path(w).resolve() for w in cfg.workspaces]
    if not any(_is_relative_to(p, r) for r in roots):
        raise UnsafePathError(f"Path is outside of configured workspaces: {p}")
    return p


def _is_relative_to(child: Path, parent: Path) -> bool:
    try:
        child.relative_to(parent)
        return True
    except ValueError:
        return False


def open_folder(path: Path) -> None:
    """Open the folder in the OS file manager."""
    if sys.platform.startswith("win"):
        os.startfile(str(path))
    elif sys.platform == "darwin":
        subprocess.Popen(["open", str(path)])
    else:
        subprocess.Popen(["xdg-open", str(path)])
```

- [ ] **Step 2: Создать `backend/app/api/shell.py`**

```python
from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.api.domains import get_config
from app.services.config_loader import CoworkConfig
from app.services.os_shell import UnsafePathError, assert_path_allowed, open_folder

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/shell", tags=["shell"])


class OpenFolderRequest(BaseModel):
    path: str


@router.post("/open-folder")
def open_folder_endpoint(
    req: OpenFolderRequest,
    cfg: CoworkConfig = Depends(get_config),
) -> dict[str, bool]:
    try:
        resolved = assert_path_allowed(req.path, cfg)
    except UnsafePathError as e:
        raise HTTPException(status_code=400, detail=str(e))
    try:
        open_folder(resolved)
    except Exception as e:
        logger.exception("open_folder failed")
        raise HTTPException(status_code=500, detail=f"Failed to open folder: {e}")
    return {"ok": True}
```

- [ ] **Step 3: Подключить роутер в `backend/app/main.py`**

Добавить строку:
```python
from app.api.shell import router as shell_router
# ...
app.include_router(shell_router)
```

- [ ] **Step 4: Write failing test `backend/tests/test_shell.py`**

```python
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_open_folder_rejects_outside_workspace():
    r = client.post("/api/shell/open-folder", json={"path": "C:\\Windows"})
    assert r.status_code == 400
    assert "outside" in r.json()["detail"].lower() or "does not" in r.json()["detail"].lower()


def test_open_folder_rejects_nonexistent():
    r = client.post("/api/shell/open-folder", json={"path": "D:\\_workspace\\__nope__"})
    assert r.status_code == 400
    assert "does not exist" in r.json()["detail"].lower()
```

Note: «boevой» тест с реальным `os.startfile` мы не включаем — он откроет проводник в CI-среде. Проверим вручную в Step 6.

- [ ] **Step 5: Run tests**

```bash
cd "D:/_workspace/ai-assistants/02_src/apps/cowork-assistant/backend" && venv/Scripts/python.exe -m pytest tests/test_shell.py -v
```

Expected: 2 passed.

- [ ] **Step 6: Manual check — реально открываем папку**

Запустить сервер:
```bash
cd "D:/_workspace/ai-assistants/02_src/apps/cowork-assistant/backend" && venv/Scripts/python.exe -m uvicorn app.main:app --reload --port 8000
```

В другом окне:
```bash
curl -X POST http://localhost:8000/api/shell/open-folder -H "Content-Type: application/json" -d '{"path":"D:\\_workspace\\ai-assistants"}'
```

Expected: `{"ok":true}` и у тебя открывается Проводник на `D:\_workspace\ai-assistants`.

- [ ] **Step 7: Commit**

```bash
cd "D:/_workspace/ai-assistants" && git add 02_src/apps/cowork-assistant/backend/app/services/os_shell.py 02_src/apps/cowork-assistant/backend/app/api/shell.py 02_src/apps/cowork-assistant/backend/app/main.py 02_src/apps/cowork-assistant/backend/tests/test_shell.py && git commit -m "feat(cowork-assistant/backend): POST /api/shell/open-folder with workspace whitelist"
```

---

## Task 7: Frontend — скопировать ассеты прототипа и перенести колор/тайп

**Files:**
- Copy: `01_projects/cowork-assistant/02_design/prototypes/main-assistant/project/colors_and_type.css` → `02_src/apps/cowork-assistant/frontend/src/styles/tokens.css`
- Copy: вся папка `01_projects/cowork-assistant/02_design/prototypes/main-assistant/project/fonts/` → `02_src/apps/cowork-assistant/frontend/public/fonts/`
- Copy: вся папка `01_projects/cowork-assistant/02_design/prototypes/main-assistant/project/assets/icons/` → `02_src/apps/cowork-assistant/frontend/public/icons/`
- Modify: `02_src/apps/cowork-assistant/frontend/src/styles/tokens.css` — поправить пути к fonts (`url('fonts/...')` → `url('/fonts/...')`)
- Create: `02_src/apps/cowork-assistant/frontend/src/styles/home-canvas.css` — выжимка CSS из `<style>` блока прототипа

- [ ] **Step 1: Скопировать fonts и icons**

```bash
cd "D:/_workspace/ai-assistants" && mkdir -p 02_src/apps/cowork-assistant/frontend/public/fonts 02_src/apps/cowork-assistant/frontend/public/icons 02_src/apps/cowork-assistant/frontend/src/styles && cp 01_projects/cowork-assistant/02_design/prototypes/main-assistant/project/fonts/* 02_src/apps/cowork-assistant/frontend/public/fonts/ && cp 01_projects/cowork-assistant/02_design/prototypes/main-assistant/project/assets/icons/* 02_src/apps/cowork-assistant/frontend/public/icons/
```

- [ ] **Step 2: Скопировать `colors_and_type.css` и подправить пути**

```bash
cd "D:/_workspace/ai-assistants" && cp "01_projects/cowork-assistant/02_design/prototypes/main-assistant/project/colors_and_type.css" 02_src/apps/cowork-assistant/frontend/src/styles/tokens.css
```

Затем sed-replace `url('fonts/` → `url('/fonts/` в `tokens.css`:
```bash
cd "D:/_workspace/ai-assistants" && sed -i "s|url('fonts/|url('/fonts/|g" 02_src/apps/cowork-assistant/frontend/src/styles/tokens.css
```

Проверить первую font-face декларацию:
```bash
grep -n "url(" "D:/_workspace/ai-assistants/02_src/apps/cowork-assistant/frontend/src/styles/tokens.css" | head -3
```

Expected: `src: url('/fonts/Fraunces-400-latin.woff2') format('woff2');` (c ведущим `/`).

- [ ] **Step 3: Создать `home-canvas.css`** — извлечь CSS из `<style>` блока в `01_projects/cowork-assistant/02_design/prototypes/main-assistant/project/Cowork - Main canvas.html` (строки 8-604 исходного файла).

Прочитать исходный HTML, скопировать содержимое между `<style>` и `</style>`, сохранить как-есть в `02_src/apps/cowork-assistant/frontend/src/styles/home-canvas.css`. Ничего не менять, только вырезать и скопировать.

- [ ] **Step 4: Импортировать стили в `main.tsx`**

Modify `frontend/src/main.tsx`:

```tsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

import './styles/tokens.css';
import './styles/home-canvas.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
```

- [ ] **Step 5: Запустить Vite dev server и убедиться, что шрифты грузятся**

Run (в фоне):
```bash
cd "D:/_workspace/ai-assistants/02_src/apps/cowork-assistant/frontend" && npm run dev
```

Через chrome-devtools MCP открыть `http://localhost:5173`, снять скриншот. Ожидаем заглушку «scaffold OK», но с правильным шрифтом (Inter Tight) и тёплым фоном (`--bg-primary: #FAF6EF`), а не системным дефолтом.

Остановить dev server.

- [ ] **Step 6: Commit**

```bash
cd "D:/_workspace/ai-assistants" && git add 02_src/apps/cowork-assistant/frontend/src/styles 02_src/apps/cowork-assistant/frontend/public 02_src/apps/cowork-assistant/frontend/src/main.tsx && git commit -m "feat(cowork-assistant/frontend): design tokens, fonts, icons, home-canvas CSS from prototype"
```

---

## Task 8: Frontend — типы, API-клиент, FLIP-хук

**Files:**
- Create: `02_src/apps/cowork-assistant/frontend/src/types/domain.ts`
- Create: `02_src/apps/cowork-assistant/frontend/src/api/client.ts`
- Create: `02_src/apps/cowork-assistant/frontend/src/hooks/useFLIP.ts`

- [ ] **Step 1: Создать `src/types/domain.ts`**

```ts
export type DomainKind = 'global' | 'group' | 'project' | 'sketch';

export interface FolderChip {
  label: string;
  path: string;
  kind: 'code' | 'docs' | 'other';
}

export interface Deploy {
  label: string;
  url: string;
}

export interface SubDomain {
  id: string;
  name: string;
  continuity: string;
  session: string | null;
  branch: string | null;
  paths: FolderChip[];
  github?: string | null;
}

export interface CommItem {
  channel: string;
  who: string;
  gist: string;
  match: string;
}

export interface Domain {
  id: string;
  kind: DomainKind;
  name: string;
  continuity: string;
  systemPrompt?: string | null;
  paths: FolderChip[];
  github?: string | null;
  deploys: Deploy[];
  sessions: string[];
  sessionShared?: string | null;
  stale: boolean;
  children: SubDomain[];
  subtitle?: string | null;
  items: unknown[];
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  ts?: number;
}
```

- [ ] **Step 2: Создать `src/api/client.ts`**

```ts
import type { ChatMessage, Domain } from '@/types/domain';

const BASE = ''; // проксируется через Vite

export async function fetchDomains(): Promise<Domain[]> {
  const r = await fetch(`${BASE}/api/domains`);
  if (!r.ok) throw new Error(`GET /api/domains failed: ${r.status}`);
  return r.json();
}

export async function openFolder(path: string): Promise<void> {
  const r = await fetch(`${BASE}/api/shell/open-folder`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path }),
  });
  if (!r.ok) {
    const body = await r.text();
    throw new Error(`open-folder failed: ${r.status} ${body}`);
  }
}

export type ChatStreamEvent =
  | { type: 'text_delta'; content: string }
  | { type: 'done' }
  | { type: 'error'; message: string };

/**
 * Стрим чата. Подписчик получает события text_delta / done / error.
 * Возвращает функцию отмены.
 */
export function streamChat(
  domainId: string,
  messages: ChatMessage[],
  onEvent: (e: ChatStreamEvent) => void,
): () => void {
  const controller = new AbortController();
  (async () => {
    try {
      const r = await fetch(`${BASE}/api/chat/${domainId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages }),
        signal: controller.signal,
      });
      if (!r.ok || !r.body) {
        onEvent({ type: 'error', message: `HTTP ${r.status}` });
        return;
      }
      const reader = r.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        // SSE events разделены двойным переводом строки
        const events = buf.split('\n\n');
        buf = events.pop() ?? '';
        for (const ev of events) {
          const lines = ev.split('\n');
          let type = 'message';
          let data = '';
          for (const l of lines) {
            if (l.startsWith('event: ')) type = l.slice(7).trim();
            else if (l.startsWith('data: ')) data += l.slice(6);
          }
          if (!data) continue;
          try {
            const payload = JSON.parse(data);
            if (type === 'text_delta') onEvent({ type: 'text_delta', content: payload.content });
            else if (type === 'done') onEvent({ type: 'done' });
            else if (type === 'error') onEvent({ type: 'error', message: payload.message ?? 'error' });
          } catch {
            // ignore malformed
          }
        }
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') {
        onEvent({ type: 'error', message: (e as Error).message });
      }
    }
  })();
  return () => controller.abort();
}
```

- [ ] **Step 3: Создать `src/hooks/useFLIP.ts` (порт из прототипа app.jsx)**

```ts
import { useCallback, useLayoutEffect, useRef } from 'react';

type Rect = { x: number; y: number; w: number; h: number };

export function useFLIP(dep: unknown) {
  const refs = useRef<Record<string, HTMLElement>>({});
  const prevRects = useRef<Record<string, Rect>>({});

  const register = useCallback((id: string, el: HTMLElement | null) => {
    if (el) refs.current[id] = el;
    else delete refs.current[id];
  }, []);

  // snapshot BEFORE commit
  useLayoutEffect(() => {
    for (const [id, el] of Object.entries(refs.current)) {
      const r = el.getBoundingClientRect();
      prevRects.current[id] = { x: r.left, y: r.top, w: r.width, h: r.height };
    }
  });

  // invert + play AFTER commit
  useLayoutEffect(() => {
    for (const [id, el] of Object.entries(refs.current)) {
      const prev = prevRects.current[id];
      if (!prev) continue;
      const now = el.getBoundingClientRect();
      const dx = prev.x - now.x;
      const dy = prev.y - now.y;
      const sx = Math.max(0.05, prev.w / Math.max(1, now.w));
      const sy = Math.max(0.05, prev.h / Math.max(1, now.h));
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01) continue;
      el.animate(
        [
          { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
          { transform: 'translate(0, 0) scale(1, 1)' },
        ],
        { duration: 520, easing: 'cubic-bezier(0.32, 0.72, 0, 1)', fill: 'both' },
      );
      const inner = el.querySelector<HTMLElement>('.tile-inner');
      if (inner) {
        inner.animate(
          [
            { transform: `scale(${1 / sx}, ${1 / sy})`, transformOrigin: 'top left' },
            { transform: 'scale(1, 1)', transformOrigin: 'top left' },
          ],
          { duration: 520, easing: 'cubic-bezier(0.32, 0.72, 0, 1)', fill: 'both' },
        );
      }
    }
  }, [dep]);

  return register;
}
```

- [ ] **Step 4: TypeScript typecheck**

```bash
cd "D:/_workspace/ai-assistants/02_src/apps/cowork-assistant/frontend" && npm run typecheck
```

Expected: 0 ошибок.

- [ ] **Step 5: Commit**

```bash
cd "D:/_workspace/ai-assistants" && git add 02_src/apps/cowork-assistant/frontend/src/types 02_src/apps/cowork-assistant/frontend/src/api 02_src/apps/cowork-assistant/frontend/src/hooks && git commit -m "feat(cowork-assistant/frontend): domain types, API client (domains+shell+SSE chat), useFLIP hook"
```

---

## Task 9: Frontend — портировать panels.jsx в TSX (примитивы и панели)

**Files:**
- Create: `02_src/apps/cowork-assistant/frontend/src/components/primitives/Icon.tsx`
- Create: `02_src/apps/cowork-assistant/frontend/src/components/primitives/PanelHead.tsx`
- Create: `02_src/apps/cowork-assistant/frontend/src/components/primitives/ContinuityNote.tsx`
- Create: `02_src/apps/cowork-assistant/frontend/src/components/primitives/ResourceRow.tsx`
- Create: `02_src/apps/cowork-assistant/frontend/src/components/primitives/SessionButtons.tsx`
- Create: `02_src/apps/cowork-assistant/frontend/src/components/primitives/MicroInput.tsx`
- Create: `02_src/apps/cowork-assistant/frontend/src/components/chat/Msg.tsx`
- Create: `02_src/apps/cowork-assistant/frontend/src/components/chat/ChatInput.tsx`
- Create: `02_src/apps/cowork-assistant/frontend/src/components/panels/ProjectPanel.tsx`
- Create: `02_src/apps/cowork-assistant/frontend/src/components/panels/GroupPanel.tsx`
- Create: `02_src/apps/cowork-assistant/frontend/src/components/panels/GlobalAssistantPanel.tsx`
- Create: `02_src/apps/cowork-assistant/frontend/src/components/panels/InfopoleSketch.tsx`
- Create: `02_src/apps/cowork-assistant/frontend/src/components/panels/CommunicationsSketch.tsx`
- Create: `02_src/apps/cowork-assistant/frontend/src/components/panels/PanelFor.tsx`
- Reference: `01_projects/cowork-assistant/02_design/prototypes/main-assistant/project/panels.jsx` (все 320 строк)

Все компоненты — **порт 1:1 из panels.jsx**, с заменой `React.useState` → `useState`, типизацией пропсов, путями к иконкам `/icons/...` вместо `assets/icons/...`. CSS-классы сохраняются как есть. **Никаких функциональных изменений** — цель этого таска перенос вёрстки.

- [ ] **Step 1: `Icon.tsx`**

```tsx
interface IconProps {
  name: string;
  size?: number;
  color?: string;
  style?: React.CSSProperties;
}

export function Icon({ name, size = 14, color = 'currentColor', style = {} }: IconProps) {
  return (
    <span
      aria-hidden
      style={{
        display: 'inline-block',
        width: size,
        height: size,
        WebkitMaskImage: `url(/icons/${name}.svg)`,
        maskImage: `url(/icons/${name}.svg)`,
        WebkitMaskRepeat: 'no-repeat',
        maskRepeat: 'no-repeat',
        WebkitMaskSize: 'contain',
        maskSize: 'contain',
        WebkitMaskPosition: 'center',
        maskPosition: 'center',
        background: color,
        flexShrink: 0,
        ...style,
      }}
    />
  );
}
```

- [ ] **Step 2: `PanelHead.tsx`**

```tsx
import type { Domain } from '@/types/domain';

interface Props {
  domain: Pick<Domain, 'name' | 'kind' | 'stale'>;
  extra?: React.ReactNode;
}

export function PanelHead({ domain, extra }: Props) {
  const italic = domain.kind === 'group' || domain.kind === 'global';
  return (
    <div className="panel-head">
      <div className="panel-title">
        {domain.kind === 'global' ? (
          <>
            <em>Global</em> Assistant
          </>
        ) : italic ? (
          <em>{domain.name}</em>
        ) : (
          domain.name
        )}
      </div>
      {extra}
      {domain.stale && <span className="panel-stale-chip">stale · 8 недель</span>}
    </div>
  );
}
```

- [ ] **Step 3: `ContinuityNote.tsx`**

```tsx
export function ContinuityNote({ children }: { children: React.ReactNode }) {
  return (
    <div className="continuity">
      <span className="continuity-mark" />
      <div className="continuity-text">{children}</div>
    </div>
  );
}
```

- [ ] **Step 4: `ResourceRow.tsx`** (чипы-папки + github + deploys)

```tsx
import type { Domain } from '@/types/domain';
import { Icon } from '@/components/primitives/Icon';
import { openFolder } from '@/api/client';

interface Props {
  domain: Pick<Domain, 'paths' | 'github' | 'deploys'>;
}

export function ResourceRow({ domain }: Props) {
  const rows: { icon: string; label: string; kind: 'path' | 'github' | 'deploy'; path?: string; url?: string }[] = [];
  (domain.paths || []).forEach((p) => rows.push({ icon: 'folder', label: p.label, kind: 'path', path: p.path }));
  if (domain.github) rows.push({ icon: 'git-branch', label: domain.github.replace('https://', ''), kind: 'github', url: domain.github });
  (domain.deploys || []).forEach((d) => rows.push({ icon: 'arrow-up-right', label: d.label, kind: 'deploy', url: d.url }));

  const handleClick = (r: (typeof rows)[number]) => (e: React.MouseEvent) => {
    e.stopPropagation();
    if (r.kind === 'path' && r.path) {
      openFolder(r.path).catch((err) => console.error('openFolder', err));
    } else if (r.url) {
      const url = r.url.startsWith('http') ? r.url : `https://${r.url}`;
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="resources">
      {rows.map((r, i) => (
        <a key={i} className={`resource resource--${r.kind}`} onClick={handleClick(r)}>
          <Icon name={r.icon} size={11} color="var(--text-muted)" />
          <span>{r.label}</span>
        </a>
      ))}
    </div>
  );
}
```

Обрати внимание: клик по чипу-папке вызывает `openFolder` (реальный endpoint). Клик по github/deploy — открывает URL в новой вкладке (простое поведение без backend-круга).

- [ ] **Step 5: `SessionButtons.tsx`** (no-op в инкременте 1)

```tsx
import { Icon } from '@/components/primitives/Icon';

interface Props {
  sessions?: string[];
  shared?: string | null;
}

export function SessionButtons({ sessions, shared }: Props) {
  if (!sessions?.length && !shared) return null;
  return (
    <div className="sessions-row">
      {(sessions || []).map((s) => (
        <button key={s} className="session-btn" onClick={(e) => e.stopPropagation()} title="session launcher — coming soon">
          <Icon name="terminal-window" size={11} color="var(--accent)" />
          <span>{s}</span>
        </button>
      ))}
      {shared && (
        <button className="session-btn session-btn--shared" onClick={(e) => e.stopPropagation()} title="session launcher — coming soon">
          <Icon name="sparkle" size={11} color="var(--sage)" />
          <span>{shared}</span>
          <span className="session-btn-sub">общая</span>
        </button>
      )}
    </div>
  );
}
```

- [ ] **Step 6: `MicroInput.tsx`**

```tsx
import { useState } from 'react';
import { Icon } from '@/components/primitives/Icon';

export function MicroInput({ placeholder, onSend }: { placeholder: string; onSend?: (text: string) => void }) {
  const [v, setV] = useState('');
  const submit = () => {
    const t = v.trim();
    if (!t) return;
    onSend?.(t);
    setV('');
  };
  return (
    <div className="micro-input" onClick={(e) => e.stopPropagation()}>
      <input
        value={v}
        onChange={(e) => setV(e.target.value)}
        placeholder={placeholder}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            submit();
          }
        }}
      />
      <button className="micro-send" disabled={!v.trim()} aria-label="send" onClick={submit}>
        <Icon name="paper-plane-tilt" size={11} color="currentColor" />
      </button>
    </div>
  );
}
```

- [ ] **Step 7: `Msg.tsx` и `ChatInput.tsx`**

`Msg.tsx`:
```tsx
import type { ChatMessage } from '@/types/domain';

export function Msg({ m }: { m: ChatMessage }) {
  const isUser = m.role === 'user';
  return (
    <div className={'msg ' + (isUser ? 'msg--user' : 'msg--assistant')}>
      <div className="msg-role">{isUser ? 'you' : 'assistant'}</div>
      <div className="msg-bubble">{m.text}</div>
    </div>
  );
}
```

`ChatInput.tsx`:
```tsx
import { useState } from 'react';
import { Icon } from '@/components/primitives/Icon';

interface Props {
  placeholder: string;
  big?: boolean;
  disabled?: boolean;
  onSend: (text: string) => void;
}

export function ChatInput({ placeholder, big, disabled, onSend }: Props) {
  const [v, setV] = useState('');
  const submit = () => {
    const t = v.trim();
    if (!t) return;
    onSend(t);
    setV('');
  };
  return (
    <div className={'chat-input ' + (big ? 'chat-input--big' : '')}>
      <textarea
        value={v}
        onChange={(e) => setV(e.target.value)}
        placeholder={placeholder}
        rows={big ? 2 : 1}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            submit();
          }
        }}
      />
      <button disabled={disabled || !v.trim()} aria-label="send" onClick={submit}>
        <Icon name="paper-plane-tilt" size={12} color="currentColor" />
      </button>
    </div>
  );
}
```

- [ ] **Step 8: `ProjectPanel.tsx`** (в инкременте 1 — без focus chat; focus-чат будет в Task 10)

```tsx
import type { ChatMessage, Domain } from '@/types/domain';
import { ContinuityNote } from '@/components/primitives/ContinuityNote';
import { MicroInput } from '@/components/primitives/MicroInput';
import { PanelHead } from '@/components/primitives/PanelHead';
import { ResourceRow } from '@/components/primitives/ResourceRow';
import { SessionButtons } from '@/components/primitives/SessionButtons';
import { FocusChat } from '@/components/chat/FocusChat';

interface Props {
  domain: Domain;
  focused: boolean;
  messages: ChatMessage[];
  streaming: boolean;
  onSend: (text: string) => void;
}

export function ProjectPanel({ domain, focused, messages, streaming, onSend }: Props) {
  return (
    <div className="panel panel--project" data-stale={domain.stale ? '1' : '0'}>
      <PanelHead domain={domain} />
      <ContinuityNote>{domain.continuity}</ContinuityNote>
      <div className="panel-body">
        <ResourceRow domain={domain} />
        <SessionButtons sessions={domain.sessions} />
      </div>
      {focused ? (
        <FocusChat
          domain={domain}
          messages={messages}
          streaming={streaming}
          onSend={onSend}
          placeholder={`спросить у ${domain.name}…`}
        />
      ) : (
        <MicroInput placeholder={`сказать ${domain.name}…`} onSend={onSend} />
      )}
    </div>
  );
}
```

- [ ] **Step 9: `FocusChat.tsx`** (`frontend/src/components/chat/FocusChat.tsx`)

```tsx
import { useEffect, useRef } from 'react';
import type { ChatMessage, Domain } from '@/types/domain';
import { ChatInput } from './ChatInput';
import { Msg } from './Msg';

interface Props {
  domain: Domain;
  messages: ChatMessage[];
  streaming: boolean;
  onSend: (text: string) => void;
  placeholder: string;
}

export function FocusChat({ messages, streaming, onSend, placeholder }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);
  return (
    <div className="focus-chat" onClick={(e) => e.stopPropagation()}>
      <div className="focus-chat-scroll" ref={scrollRef}>
        {messages.map((m, i) => (
          <Msg key={i} m={m} />
        ))}
      </div>
      <ChatInput placeholder={placeholder} disabled={streaming} onSend={onSend} />
    </div>
  );
}
```

- [ ] **Step 10: `GroupPanel.tsx`** (порт `GroupPanel` из panels.jsx 149-199 строки)

```tsx
import type { ChatMessage, Domain, SubDomain } from '@/types/domain';
import { ContinuityNote } from '@/components/primitives/ContinuityNote';
import { Icon } from '@/components/primitives/Icon';
import { MicroInput } from '@/components/primitives/MicroInput';
import { PanelHead } from '@/components/primitives/PanelHead';
import { ResourceRow } from '@/components/primitives/ResourceRow';
import { SessionButtons } from '@/components/primitives/SessionButtons';
import { FocusChat } from '@/components/chat/FocusChat';

interface Props {
  domain: Domain;
  focused: boolean;
  messages: ChatMessage[];
  streaming: boolean;
  onSend: (text: string) => void;
}

export function GroupPanel({ domain, focused, messages, streaming, onSend }: Props) {
  return (
    <div className="panel panel--group">
      <PanelHead domain={domain} extra={<span className="panel-eyebrow">domain group · {domain.children.length} sub</span>} />
      <ContinuityNote>{domain.continuity}</ContinuityNote>
      {focused && (
        <div className="panel-body">
          <ResourceRow domain={domain} />
          <SessionButtons shared={domain.sessionShared ?? null} />
        </div>
      )}
      <div className="sub-grid" data-focused={focused ? '1' : '0'}>
        {domain.children.map((ch) => (
          <MiniProject key={ch.id} sub={ch} expanded={focused} />
        ))}
      </div>
      {!focused && (
        <div className="panel-body panel-body--tight">
          <SessionButtons shared={domain.sessionShared ?? null} />
        </div>
      )}
      {focused ? (
        <FocusChat domain={domain} messages={messages} streaming={streaming} onSend={onSend} placeholder={`спросить у ${domain.name}…`} />
      ) : (
        <MicroInput placeholder={`сказать ${domain.name}…`} onSend={onSend} />
      )}
    </div>
  );
}

function MiniProject({ sub, expanded }: { sub: SubDomain; expanded: boolean }) {
  return (
    <div className={'mini ' + (expanded ? 'mini--expanded' : '')} onClick={(e) => e.stopPropagation()}>
      <div className="mini-head">
        <div className="mini-name">{sub.name}</div>
        {sub.session && (
          <span className="mini-session">
            <Icon name="terminal-window" size={9} color="var(--accent)" />
            {sub.session}
          </span>
        )}
      </div>
      {expanded && (
        <>
          <div className="mini-continuity">{sub.continuity}</div>
          <div className="mini-meta">
            {sub.branch && (
              <span>
                <Icon name="git-branch" size={9} color="var(--text-muted)" /> {sub.branch}
              </span>
            )}
            {sub.paths[0] && <span className="mini-path">{sub.paths[0].label}</span>}
          </div>
        </>
      )}
    </div>
  );
}
```

- [ ] **Step 11: `GlobalAssistantPanel.tsx`** (порт строк 214-235 panels.jsx)

```tsx
import { useEffect, useRef } from 'react';
import type { ChatMessage, Domain } from '@/types/domain';
import { ContinuityNote } from '@/components/primitives/ContinuityNote';
import { Icon } from '@/components/primitives/Icon';
import { PanelHead } from '@/components/primitives/PanelHead';
import { ChatInput } from '@/components/chat/ChatInput';
import { Msg } from '@/components/chat/Msg';

interface Props {
  domain: Domain;
  focused: boolean;
  messages: ChatMessage[];
  streaming: boolean;
  onSend: (text: string) => void;
}

export function GlobalAssistantPanel({ domain, focused, messages, streaming, onSend }: Props) {
  const shown = focused ? messages : messages.slice(-2);
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);
  return (
    <div className="panel panel--global">
      <PanelHead domain={domain} extra={<span className="panel-eyebrow">home assistant</span>} />
      <ContinuityNote>{domain.continuity}</ContinuityNote>
      <div className="global-chat-scroll" ref={scrollRef} onClick={(e) => e.stopPropagation()}>
        {shown.map((m, i) => (
          <Msg key={i} m={m} />
        ))}
      </div>
      <div className="global-footer" onClick={(e) => e.stopPropagation()}>
        <button className="quiet-btn" title="новый проект — coming soon">
          <Icon name="plus" size={11} color="var(--accent)" />
          <span>новый проект</span>
        </button>
        <span className="quiet-sep" />
        <span className="quiet-meta">локально · z.ai</span>
      </div>
      <ChatInput placeholder="что в фокусе?" big disabled={streaming} onSend={onSend} />
    </div>
  );
}
```

- [ ] **Step 12: `InfopoleSketch.tsx`** (порт 239-249)

```tsx
import type { Domain } from '@/types/domain';
import { ContinuityNote } from '@/components/primitives/ContinuityNote';
import { PanelHead } from '@/components/primitives/PanelHead';

export function InfopoleSketch({ domain }: { domain: Domain }) {
  return (
    <div className="panel panel--sketch">
      <PanelHead domain={domain} extra={<span className="panel-eyebrow">{domain.subtitle}</span>} />
      <ContinuityNote>{domain.continuity}</ContinuityNote>
      <ul className="sketch-list">
        {(domain.items as string[]).map((t, i) => (
          <li key={i}>{t}</li>
        ))}
      </ul>
    </div>
  );
}
```

- [ ] **Step 13: `CommunicationsSketch.tsx`** (порт 251-270)

```tsx
import type { CommItem, Domain } from '@/types/domain';
import { ContinuityNote } from '@/components/primitives/ContinuityNote';
import { PanelHead } from '@/components/primitives/PanelHead';

export function CommunicationsSketch({ domain }: { domain: Domain }) {
  const items = domain.items as CommItem[];
  return (
    <div className="panel panel--sketch">
      <PanelHead domain={domain} extra={<span className="panel-eyebrow">{domain.subtitle}</span>} />
      <ContinuityNote>{domain.continuity}</ContinuityNote>
      <div className="sketch-comm">
        {items.map((m, i) => (
          <div key={i} className="comm-row">
            <div className="comm-meta">
              <span className="comm-channel">{m.channel}</span>
              <span className="comm-who">{m.who}</span>
            </div>
            <div className="comm-gist">{m.gist}</div>
            <div className="comm-match">→ {m.match}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 14: `PanelFor.tsx`** (диспетчер)

```tsx
import type { ChatMessage, Domain } from '@/types/domain';
import { GlobalAssistantPanel } from './GlobalAssistantPanel';
import { GroupPanel } from './GroupPanel';
import { ProjectPanel } from './ProjectPanel';
import { InfopoleSketch } from './InfopoleSketch';
import { CommunicationsSketch } from './CommunicationsSketch';

interface Props {
  domain: Domain;
  focused: boolean;
  messages: ChatMessage[];
  streaming: boolean;
  onSend: (text: string) => void;
}

export function PanelFor({ domain, focused, messages, streaming, onSend }: Props) {
  switch (domain.kind) {
    case 'global':
      return <GlobalAssistantPanel domain={domain} focused={focused} messages={messages} streaming={streaming} onSend={onSend} />;
    case 'group':
      return <GroupPanel domain={domain} focused={focused} messages={messages} streaming={streaming} onSend={onSend} />;
    case 'project':
      return <ProjectPanel domain={domain} focused={focused} messages={messages} streaming={streaming} onSend={onSend} />;
    case 'sketch':
      return domain.id === 'infopole' ? <InfopoleSketch domain={domain} /> : <CommunicationsSketch domain={domain} />;
    default:
      return null;
  }
}
```

- [ ] **Step 15: TypeScript typecheck**

```bash
cd "D:/_workspace/ai-assistants/02_src/apps/cowork-assistant/frontend" && npm run typecheck
```

Expected: 0 ошибок.

- [ ] **Step 16: Commit**

```bash
cd "D:/_workspace/ai-assistants" && git add 02_src/apps/cowork-assistant/frontend/src/components && git commit -m "feat(cowork-assistant/frontend): port prototype panel components to TSX"
```

---

## Task 10: Frontend — порт App.tsx (bento, FLIP, state-switcher) + хук чата

**Files:**
- Create: `02_src/apps/cowork-assistant/frontend/src/hooks/useDomainChat.ts`
- Rewrite: `02_src/apps/cowork-assistant/frontend/src/App.tsx` (полный порт app.jsx с bento-layout и 3 состояниями)

- [ ] **Step 1: Создать `src/hooks/useDomainChat.ts`** (стрим + localStorage)

```ts
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChatMessage } from '@/types/domain';
import { streamChat } from '@/api/client';

const KEY = (id: string) => `cowork.chat.${id}`;

function loadHistory(id: string): ChatMessage[] {
  try {
    const raw = localStorage.getItem(KEY(id));
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function saveHistory(id: string, msgs: ChatMessage[]) {
  try {
    localStorage.setItem(KEY(id), JSON.stringify(msgs));
  } catch {
    // quota или disabled — молча
  }
}

export function useDomainChat(domainId: string) {
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadHistory(domainId));
  const [streaming, setStreaming] = useState(false);
  const cancelRef = useRef<(() => void) | null>(null);

  // перезагрузка истории при смене домена
  useEffect(() => {
    setMessages(loadHistory(domainId));
  }, [domainId]);

  // сохраняем на каждое изменение
  useEffect(() => {
    saveHistory(domainId, messages);
  }, [domainId, messages]);

  const send = useCallback(
    (text: string) => {
      if (streaming) return;
      const userMsg: ChatMessage = { role: 'user', text, ts: Date.now() };
      const assistantMsg: ChatMessage = { role: 'assistant', text: '', ts: Date.now() };
      const newHistory = [...messages, userMsg, assistantMsg];
      setMessages(newHistory);
      setStreaming(true);

      const msgsForServer = [...messages, userMsg];
      cancelRef.current = streamChat(domainId, msgsForServer, (e) => {
        if (e.type === 'text_delta') {
          setMessages((prev) => {
            const copy = [...prev];
            const last = copy[copy.length - 1];
            if (last && last.role === 'assistant') {
              copy[copy.length - 1] = { ...last, text: last.text + e.content };
            }
            return copy;
          });
        } else if (e.type === 'done') {
          setStreaming(false);
          cancelRef.current = null;
        } else if (e.type === 'error') {
          setMessages((prev) => {
            const copy = [...prev];
            const last = copy[copy.length - 1];
            if (last && last.role === 'assistant') {
              copy[copy.length - 1] = { ...last, text: (last.text ? last.text + '\n\n' : '') + `⚠️ ${e.message}` };
            }
            return copy;
          });
          setStreaming(false);
          cancelRef.current = null;
        }
      });
    },
    [domainId, messages, streaming],
  );

  useEffect(() => () => cancelRef.current?.(), []);

  return { messages, streaming, send };
}
```

- [ ] **Step 2: Переписать `src/App.tsx`** (полный порт app.jsx с адаптацией к типам и хуку чата)

```tsx
import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchDomains } from '@/api/client';
import { useFLIP } from '@/hooks/useFLIP';
import { useDomainChat } from '@/hooks/useDomainChat';
import { PanelFor } from '@/components/panels/PanelFor';
import { Icon } from '@/components/primitives/Icon';
import type { Domain } from '@/types/domain';

type Span = { cols: number; rows: number };
type Layout = Record<string, Span>;
type StateName = 'overview' | 'economic' | 'ai';

const BASE_STATE: Layout = {
  'label-dev': { cols: 12, rows: 1 },
  'global-assistant': { cols: 4, rows: 3 },
  'ai-assistants': { cols: 4, rows: 3 },
  'economic-magazine': { cols: 4, rows: 3 },
  'graph-parsing-714': { cols: 3, rows: 3 },
  'deep-research-listing': { cols: 3, rows: 3 },
  'graph-parsing-706': { cols: 3, rows: 3 },
  'team-assistant': { cols: 3, rows: 3 },
  infopole: { cols: 6, rows: 2 },
  communications: { cols: 6, rows: 2 },
};

const FOCUS_ECONOMIC: Layout = {
  'economic-magazine': { cols: 8, rows: 7 },
  'global-assistant': { cols: 4, rows: 3 },
  'ai-assistants': { cols: 4, rows: 2 },
  'graph-parsing-714': { cols: 2, rows: 2 },
  'graph-parsing-706': { cols: 2, rows: 2 },
  'deep-research-listing': { cols: 3, rows: 2 },
  'team-assistant': { cols: 3, rows: 2 },
  infopole: { cols: 3, rows: 2 },
  communications: { cols: 3, rows: 2 },
};

const FOCUS_AI: Layout = {
  'ai-assistants': { cols: 8, rows: 7 },
  'global-assistant': { cols: 4, rows: 3 },
  'economic-magazine': { cols: 4, rows: 2 },
  'graph-parsing-714': { cols: 2, rows: 2 },
  'graph-parsing-706': { cols: 2, rows: 2 },
  'deep-research-listing': { cols: 3, rows: 2 },
  'team-assistant': { cols: 3, rows: 2 },
  infopole: { cols: 3, rows: 2 },
  communications: { cols: 3, rows: 2 },
};

const LAYOUTS: Record<StateName, Layout> = { overview: BASE_STATE, economic: FOCUS_ECONOMIC, ai: FOCUS_AI };

const ORDER: Record<StateName, string[]> = {
  overview: ['label-dev', 'global-assistant', 'ai-assistants', 'economic-magazine', 'graph-parsing-714', 'deep-research-listing', 'graph-parsing-706', 'team-assistant', 'infopole', 'communications'],
  economic: ['economic-magazine', 'global-assistant', 'ai-assistants', 'graph-parsing-714', 'graph-parsing-706', 'deep-research-listing', 'team-assistant', 'infopole', 'communications'],
  ai: ['ai-assistants', 'global-assistant', 'economic-magazine', 'graph-parsing-714', 'graph-parsing-706', 'deep-research-listing', 'team-assistant', 'infopole', 'communications'],
};

const STATE_LABELS: Record<StateName, { title: string; note: string }> = {
  overview: { title: 'ровный обзор', note: 'все панели в естественных размерах' },
  economic: { title: 'focus · economic-magazine', note: 'проект умеренно расширен, соседи сжались' },
  ai: { title: 'focus · ai-assistants', note: 'домен-группа раскрыла суб-проекты и чат' },
};

export default function App() {
  const [state, setState] = useState<StateName>('overview');
  const [domains, setDomains] = useState<Domain[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchDomains()
      .then((list) => setDomains(list))
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setState('overview');
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const register = useFLIP(state);

  const focusedId = state === 'overview' ? null : state === 'economic' ? 'economic-magazine' : 'ai-assistants';

  const onTileClick = useCallback(
    (d: Domain) => {
      if (d.id === 'economic-magazine') setState(state === 'economic' ? 'overview' : 'economic');
      else if (d.id === 'ai-assistants') setState(state === 'ai' ? 'overview' : 'ai');
    },
    [state],
  );

  const domainById = useMemo(() => Object.fromEntries((domains ?? []).map((d) => [d.id, d])), [domains]);
  const now = new Date();
  const timeStr = now.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

  if (error) return <div style={{ padding: 40, fontFamily: 'sans-serif', color: '#B34D3C' }}>Не удалось загрузить домены: {error}</div>;
  if (!domains) return <div style={{ padding: 40, fontFamily: 'sans-serif' }}>Загружаем домены…</div>;

  const layout = LAYOUTS[state];
  const order = ORDER[state];

  return (
    <div className="app" data-screen-label={`home-${state}`}>
      <header className="top-bar">
        <div className="top-left">
          <span className="brand-mark" />
          <span className="brand-wordmark">cowork</span>
        </div>
        <div className="top-center">
          <span className="state-title">{STATE_LABELS[state].title}</span>
          <span className="state-note">{STATE_LABELS[state].note}</span>
        </div>
        <div className="top-right">
          <span>Евгений</span>
          <span className="top-sep">·</span>
          <span className="top-time">{timeStr}</span>
        </div>
      </header>

      <StateSwitcher state={state} onChange={setState} />

      <main className="canvas">
        <div className={`bento bento--${state}`}>
          {order.map((id) => {
            if (id === 'label-dev') {
              return (
                <div
                  key={id}
                  className="domain-label domain-label--accent"
                  style={{ gridColumn: `span ${layout[id].cols}`, gridRow: `span ${layout[id].rows}` }}
                >
                  <span className="domain-label-dot" />
                  <span className="domain-label-title">Разработки</span>
                  <span className="domain-label-sub">домен · 7 проектов + global</span>
                </div>
              );
            }
            const d = domainById[id];
            if (!d) return null;
            return (
              <Tile
                key={d.id}
                domain={d}
                span={layout[d.id]}
                focused={focusedId === d.id}
                dim={!!focusedId && focusedId !== d.id && d.kind !== 'global'}
                register={register}
                onClick={() => onTileClick(d)}
              />
            );
          })}
        </div>
      </main>

      <footer className="bottom-hint">
        <span className="hint-key">Esc</span>
        <span>сбросить фокус</span>
        <span className="hint-sep">·</span>
        <span>
          клик по <em>economic-magazine</em> или <em>ai-assistants</em> — focus
        </span>
      </footer>
    </div>
  );
}

interface TileProps {
  domain: Domain;
  span: Span;
  focused: boolean;
  dim: boolean;
  register: (id: string, el: HTMLElement | null) => void;
  onClick: () => void;
}

function Tile({ domain, span, focused, dim, register, onClick }: TileProps) {
  const clickable = domain.id === 'economic-magazine' || domain.id === 'ai-assistants';
  const { messages, streaming, send } = useDomainChat(domain.id);

  return (
    <div
      ref={(el) => register(domain.id, el)}
      className={
        'tile' +
        ` tile--${domain.kind}` +
        (focused ? ' tile--focused' : '') +
        (dim ? ' tile--dim' : '') +
        (clickable ? ' tile--clickable' : '')
      }
      style={{ gridColumn: `span ${span.cols}`, gridRow: `span ${span.rows}` }}
      onClick={clickable ? onClick : undefined}
      data-domain={domain.id}
      data-screen-label={`domain-${domain.id}`}
    >
      <div className="tile-inner">
        <PanelFor domain={domain} focused={focused} messages={messages} streaming={streaming} onSend={send} />
      </div>
      {focused && (
        <button
          className="tile-close"
          onClick={(e) => {
            e.stopPropagation();
            onClick();
          }}
          aria-label="Сбросить фокус"
        >
          <Icon name="x" size={13} color="var(--text-secondary)" />
        </button>
      )}
    </div>
  );
}

function StateSwitcher({ state, onChange }: { state: StateName; onChange: (s: StateName) => void }) {
  const items: { id: StateName; label: string }[] = [
    { id: 'overview', label: 'overview' },
    { id: 'economic', label: 'focus · economic' },
    { id: 'ai', label: 'focus · ai-assistants' },
  ];
  return (
    <div className="switcher" role="tablist">
      {items.map((it) => (
        <button
          key={it.id}
          className={'switcher-btn ' + (state === it.id ? 'switcher-btn--active' : '')}
          onClick={() => onChange(it.id)}
          role="tab"
          aria-selected={state === it.id}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}
```

- [ ] **Step 3: TypeScript typecheck**

```bash
cd "D:/_workspace/ai-assistants/02_src/apps/cowork-assistant/frontend" && npm run typecheck
```

Expected: 0 ошибок.

- [ ] **Step 4: Commit**

```bash
cd "D:/_workspace/ai-assistants" && git add 02_src/apps/cowork-assistant/frontend/src/App.tsx 02_src/apps/cowork-assistant/frontend/src/hooks/useDomainChat.ts && git commit -m "feat(cowork-assistant/frontend): App shell with bento layout, FLIP, 3 focus states, chat wiring"
```

---

## Task 11: E2E verification через chrome-devtools MCP

**Files:**
- Modify: (ничего не меняем, только прогон)

- [ ] **Step 1: Запустить backend**

В фоне:
```bash
cd "D:/_workspace/ai-assistants/02_src/apps/cowork-assistant/backend" && venv/Scripts/python.exe -m uvicorn app.main:app --reload --port 8000
```

- [ ] **Step 2: Запустить frontend**

В фоне:
```bash
cd "D:/_workspace/ai-assistants/02_src/apps/cowork-assistant/frontend" && npm run dev
```

- [ ] **Step 3: Через chrome-devtools MCP открыть `http://localhost:5173`, сделать скриншот overview-состояния**

Использовать инструменты chrome-devtools MCP (`new_page`, `navigate_page`, `take_screenshot`). Screenshots сохранить в памяти сессии.

Ожидаем видеть: 10 панелей в bento-раскладке (Разработки-label сверху, global + 3 средних в верхнем ряду, 4 узких проектных в среднем, 2 skeleton-панели Инфополе/Коммуникации внизу). Шрифты `Fraunces`/`Inter Tight` применяются, фон тёплый cream, акцент terracotta.

- [ ] **Step 4: Кликнуть на панель `economic-magazine`, сделать скриншот focus-состояния**

Ожидаем FLIP-анимацию (длина ~520мс), economic-magazine раскрывается в 8×7, остальные пере-упаковываются. В раскрытом виде видим focus-chat.

- [ ] **Step 5: В focus-chat ввести «привет одним словом» и отправить**

Ожидаем: streaming-ответ от z.ai появляется побуквенно в assistant bubble.

- [ ] **Step 6: Нажать Esc — возврат в overview**

Ожидаем FLIP анимирует обратный переход, чат остался в localStorage (можно перезагрузить страницу и убедиться, что история в economic-magazine сохранилась).

- [ ] **Step 7: Клик по folder-chip в панели `economic-magazine`**

Ожидаем: на машине пользователя открывается Проводник на `D:\_workspace\economic-magazine` (или 400-ошибка в консоли, если такой папки нет у пользователя — тогда проверить на `ai-assistants` pathе).

- [ ] **Step 8: Клик по focus-state «focus · ai-assistants» через state-switcher**

Ожидаем: ai-assistants раскрывается в 8×7, показывает мини-панели суб-проектов развёрнуто, focus-чат снизу. Также работает: посылаем сообщение, идёт стрим.

- [ ] **Step 9: Проверить консоль браузера — ошибок быть не должно**

Через `list_console_messages` MCP. Допускаются только warnings про deprecated (если есть в dev-режиме React StrictMode).

- [ ] **Step 10: Остановить оба сервера**

- [ ] **Step 11: Commit — пустой (верификация)**

Ничего не коммитим, только фиксируем факт успешной сдачи в чате. Если что-то не прошло — создать follow-up task и править в отдельном commit.

---

## Self-Review (writing-plans skill)

**Spec coverage check:**
- §1 цель инкремента 1 (end-to-end: визуал + чат + folder chips) → Tasks 7-11 (визуал), 4-5 (чат), 6 + 9 step 4 (chips).
- §2 стек (React/Vite/TS, FastAPI, z.ai) → Task 1 (scaffold), Task 4 (llm.py), Task 7 (tokens/fonts).
- §3 структура репозитория → Task 1 создаёт всю структуру.
- §4 data contract (`Domain`, `ChatMessage`, `cowork.config.json`) → Task 2 (pydantic), Task 8 (TS-типы).
- §5 API — 3 endpoint'а → Task 3 (domains), Task 5 (chat SSE), Task 6 (open-folder).
- §6 поток данных (SSE через React state, localStorage) → Task 10 (`useDomainChat`).
- §7 ошибки (SSE error event, 400 open-folder, config validation) → Task 4 (error-event), Task 6 (400), Task 2 (pydantic).
- §8 тестирование (боевой z.ai, chrome-devtools MCP) → Task 4 integration test, Task 11 MCP verification.
- §9 безопасность (`.gitignore` для .env, whitelist workspaces, CORS) → Task 1 (gitignore), Task 6 (whitelist), Task 3 (CORS).

Всё покрыто.

**Placeholder check:** нигде нет TBD/TODO/«handle edge cases» без конкретики. Код полный в каждом шаге.

**Type consistency:** `ChatMessage` содержит `{role, text, ts?}` и на бэке (pydantic `ChatMessage`), и на фронте (`types/domain.ts`). `Domain.children` — список `SubDomain`. `useDomainChat` возвращает `{messages, streaming, send}` — используется в `Tile` и прокидывается в `PanelFor`. Всё согласовано.

---

*Конец плана.*
