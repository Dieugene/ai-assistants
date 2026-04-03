# Implementation Plan: Search Assistant

## Цель

Единый ИИ-ассистент для глубокого поиска информации. Принимает запрос на обычном языке, выполняет поиск через Parallel Task API, формирует результат в нужном виде (текстовый отчёт или Excel-таблица). Заменяет 4 отдельных Google Apps Script сервиса одним универсальным инструментом.

## Обзор модулей

### Архитектурная схема

```mermaid
graph TD
    U[Пользователь] --> FE[Frontend<br/>React + assistant-ui]
    FE -->|REST + SSE| BE[Backend<br/>FastAPI]
    BE -->|Chat Completions| LLM[z.ai GLM-5.1]
    BE -->|Task API| PAR[Parallel AI]
    BE --> DB[(SQLite)]
    BE -->|xlsx/docx| FILES[Файлы результатов]
    LLM -->|Tool Calls| BE
```

### Описание модулей

**Frontend (React + Vite + assistant-ui + shadcn/ui + Tailwind)**
- Назначение: Chat UI, авторизация, управление сессиями, скачивание файлов
- Зависимости: Backend API
- Предоставляет: SPA, обслуживается FastAPI в production

**Backend API (FastAPI)**
- Назначение: REST API, SSE streaming, оркестрация LLM, фоновые задачи
- Зависимости: z.ai API, Parallel API, SQLite
- Предоставляет: /api/auth/*, /api/sessions/*, /api/chat/*, /api/files/*

**LLM Service (z.ai GLM-5.1)**
- Назначение: Понимание запросов пользователя, формулирование поисковых задач, форматирование результатов
- Инструменты (tool calling): create_search, get_search_status, format_results_excel

**Parallel Service**
- Назначение: Создание поисковых задач, поллинг статуса, получение результатов
- Background worker для автоматической проверки статуса

**Database (SQLite)**
- Таблицы: users, sessions, messages, search_tasks

## Итерация 1: Backend Foundation

**Цель:** Работающий API с авторизацией и управлением сессиями

**Модули:**
1. FastAPI application skeleton
2. SQLite models (SQLAlchemy)
3. JWT authentication с предзаданными пользователями
4. Session CRUD API
5. Message storage API

**Интерфейсы:**

```python
# Auth
POST /api/auth/login  {username, password} -> {token, user}
GET  /api/auth/me     -> {user}

# Sessions
GET    /api/sessions              -> [Session]
POST   /api/sessions              -> Session
GET    /api/sessions/{id}         -> Session
DELETE /api/sessions/{id}         -> ok
GET    /api/sessions/{id}/messages -> [Message]
```

**Критерии готовности:**
- [ ] Авторизация работает (login, JWT validation)
- [ ] CRUD сессий работает
- [ ] Сообщения сохраняются в БД

## Итерация 2: Frontend Foundation

**Цель:** Chat UI с авторизацией и управлением сессиями

**Модули:**
1. Vite + React + Tailwind + shadcn/ui setup
2. assistant-ui с кастомным ChatModelAdapter
3. Login page
4. Session sidebar
5. Chat page с streaming

**Критерии готовности:**
- [ ] Login/logout работает
- [ ] Список сессий отображается
- [ ] Чат отправляет сообщения и получает streaming ответы

## Итерация 3: LLM Integration

**Цель:** Ассистент понимает запросы и ведёт диалог

**Модули:**
1. z.ai GLM-5.1 интеграция через zai-sdk
2. System prompt для поискового ассистента
3. SSE streaming ответов в чат
4. Tool definitions (create_search, check_status)

**Интерфейсы:**

```python
# Chat (SSE stream)
POST /api/chat/{session_id}  {message} -> SSE stream of chunks
```

**Критерии готовности:**
- [ ] LLM отвечает на сообщения через SSE
- [ ] Tool calling работает
- [ ] Контекст сессии передаётся в LLM

## Итерация 4: Parallel Integration

**Цель:** Полный цикл поиска через Parallel API

**Модули:**
1. Parallel SDK интеграция
2. Создание задач с output_schema
3. Background polling worker
4. Обработка результатов
5. Генерация Excel (openpyxl)
6. Генерация текстовых отчётов

**Интерфейсы:**

```python
# Files
GET /api/files/{file_id}  -> файл для скачивания

# Search tasks (internal)
POST   /api/search-tasks          -> SearchTask
GET    /api/search-tasks/{id}     -> SearchTask with status
```

**Критерии готовности:**
- [ ] Поиск создаётся через Parallel API
- [ ] Поллинг отслеживает статус
- [ ] Результаты парсятся и сохраняются
- [ ] Excel генерируется и доступен для скачивания
- [ ] Текстовые отчёты формируются в чат

## Итерация 5: Docker & Production

**Цель:** Готовый к деплою контейнер

**Модули:**
1. Dockerfile (multi-stage: build frontend + Python runtime)
2. docker-compose.yml
3. .env.example
4. Health checks

**Критерии готовности:**
- [ ] docker-compose up запускает рабочую систему
- [ ] Данные персистентны (volume для SQLite и файлов)
- [ ] .env.example документирует все переменные

## Критический путь

```
Backend Foundation → LLM Integration → Parallel Integration → E2E Testing → Docker
        ↕ (параллельно)
Frontend Foundation ──────────────────→ E2E Testing
```

## Стратегия тестирования

**Без моков.** Все тесты используют реальные API:
- z.ai GLM-5.1 с реальным ключом
- Parallel Task API с реальным ключом
- Проверка результатов по данным из deployed-сервисов
