# OKR Assistant — POC

OKR-ассистент в формате диалога с LLM: пользователь отвечает на вопросы о своём бизнесе, ассистент ведёт его через фазы построения OKR-контура (контекст → цели → ключевые результаты → выравнивание → каденция → ревизия) и в реальном времени собирает артефакты методологии в правой панели. На выходе — экспорт артефактов в xlsx (три листа: дерево OKR, плоская таблица, план чекинов).

Ключевая гипотеза: **пользователь не должен знать OKR, чтобы получить корректные OKR** — методологию держит ассистент. Центральная сущность — **OKR-контур** (один контур = один диалог = один набор артефактов).

Текущий POC использует z.ai GLM-5.1 через OpenAI-совместимый endpoint, хранит всё в SQLite, стримит ответ LLM и tool-call события через SSE.

---

## Быстрый запуск (docker-compose)

Требуется установленный Docker Desktop.

```bash
cd 02_src/apps/okr-assistant
cp .env.example .env   # подставь свой ZAI_API_KEY, если .env ещё нет
docker-compose up --build -d
```

Открыть: **http://localhost:3000**

Остановить:

```bash
docker-compose down
```

Данные (SQLite-база и сгенерированные xlsx) сохраняются в именованном volume `okr_data` — переживают пересборку образов.

---

## Тестовые аккаунты

| Логин    | Пароль     | Роль         |
|----------|------------|--------------|
| owner1   | okr123     | владелец     |
| owner2   | okr123     | владелец     |
| admin    | admin123   | администратор|

Аккаунты создаются автоматически при первом старте backend (seed из `backend/app/routers/auth.py`).

---

## Документы

- Концепт: [`01_specs/01_concept_okr_assistant.md`](01_specs/01_concept_okr_assistant.md)
- План реализации: [`00_architecture/implementation_plan.md`](00_architecture/implementation_plan.md)
- Бэклог: [`backlog.md`](backlog.md)
- Дизайн-прототип: [`02_design/`](02_design/)

---

## Структура кода

Монорепо `ai-assistants/` содержит несколько независимых приложений в `02_src/apps/`. Код OKR-ассистента лежит рядом с кодом search-assistant:

```
02_src/apps/okr-assistant/
├── backend/               # FastAPI + SQLAlchemy async + SQLite + SSE
│   ├── app/
│   │   ├── main.py        # точка входа, lifespan, CORS
│   │   ├── config.py      # настройки (ZAI_API_KEY, JWT_SECRET, DB)
│   │   ├── models.py      # User, Contour, Message, Artifact
│   │   ├── auth.py        # bcrypt + JWT
│   │   ├── routers/       # auth, contours, chat (SSE), export
│   │   ├── services/      # llm.py (z.ai), tools.py (OKR-tools), excel_generator.py
│   │   └── prompts/       # okr_system.py (system prompt методологии)
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/              # Vite + React 19 + TypeScript, собственная CSS design-system
│   ├── src/
│   │   ├── pages/         # LoginPage, ContourListPage, WorkspacePage
│   │   ├── components/    # ChatPane, ArtifactPanel, таб-компоненты, модалки
│   │   ├── hooks/         # useAuth, useContours, useContour (SSE)
│   │   ├── lib/           # api.ts, sse.ts
│   │   └── design-system/ # tokens.css, wordmark.svg
│   ├── Dockerfile         # multi-stage: node build + nginx serve
│   └── nginx.conf         # SPA catch-all + /api SSE-friendly proxy
├── docker-compose.yml
└── .env                   # ZAI_API_KEY, JWT_SECRET, DATABASE_URL
```

Документация проекта лежит отдельно — в `01_projects/okr-assistant/`, код — в `02_src/apps/okr-assistant/`. Оба дерева коммитятся в один git-репозиторий.

---

## Dev-режим без docker

Удобно при активной разработке — быстрее итерация, без пересборки образа.

### Backend

```bash
cd 02_src/apps/okr-assistant/backend
python -m venv venv
source venv/Scripts/activate       # Windows/git-bash; на Linux/macOS — venv/bin/activate
pip install -r requirements.txt

# Скопировать .env (пример:)
# ZAI_API_KEY=...
# JWT_SECRET=...
# DATABASE_URL=sqlite+aiosqlite:///./data/okr_assistant.db
# Ключ z.ai можно взять из search-assistant (у POC общий аккаунт).

uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Frontend

```bash
cd 02_src/apps/okr-assistant/frontend
npm install
npm run dev
```

Vite поднимется на http://localhost:5173 и проксирует `/api` на `http://localhost:8000` (см. `vite.config.ts`).

---

## Ограничения POC (из §8 концепта)

- Нет чекинов и прогресс-трекинга по факту — только план каденции.
- Нет многопользовательской работы внутри одного контура (редактирует только владелец).
- Нет работающей иерархии контуров — только визуальная заглушка дерева выравнивания.
- Нет библиотеки шаблонов и лучших практик (привнесёт партнёр-методолог).
- Нет role-based авторизации и аудита.
- Нет тёмной темы.

Критерий готовности POC: партнёр-методолог, пройдя путь от пустого контура до экспорта, формулирует конкретный список содержательных доработок.
