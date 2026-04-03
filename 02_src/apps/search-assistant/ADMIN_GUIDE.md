# Руководство администратора — Поисковый ассистент

## Запуск (development)

```bash
# Backend
cd 02_src/apps/search-assistant/backend
python -m venv venv
venv/Scripts/pip install -r requirements.txt   # Windows
uvicorn app.main:app --host 0.0.0.0 --port 8000

# Frontend
cd 02_src/apps/search-assistant/frontend
npm install
npm run dev
```

Frontend: http://localhost:5173  
Backend API: http://localhost:8000  

## Запуск (production / Docker)

```bash
cd 02_src/apps/search-assistant
docker-compose up -d --build
```

Приложение будет доступно на порту 80.

## Конфигурация (.env)

Файл `02_src/apps/search-assistant/.env`:

| Переменная | Описание |
|-----------|----------|
| `ZAI_API_KEY` | API-ключ z.ai (coding plan). Endpoint: `https://api.z.ai/api/coding/paas/v4/` |
| `PARALLEL_API_KEY` | API-ключ Parallel AI. Endpoint: `https://api.parallel.ai/v1/` |
| `JWT_SECRET` | Секрет для подписи JWT-токенов (любая строка, заменить в production) |
| `DATABASE_URL` | Путь к SQLite. По умолчанию: `sqlite:///./data/search_assistant.db` |

## API администратора

Все admin-запросы требуют JWT-токен пользователя `admin`.

### Получение токена

```
POST /api/auth/login
Content-Type: application/json

{"username": "admin", "password": "admin123"}
```

Ответ: `{"token": "eyJ...", "user": {...}}`

Токен действует 30 дней. Добавляйте во все последующие запросы:

```
Authorization: Bearer eyJ...
```

### Управление пользователями

| Метод | URL | Body | Описание |
|-------|-----|------|----------|
| `GET` | `/api/admin/users` | — | Список пользователей |
| `POST` | `/api/admin/users` | `{"username":"ivan","password":"pass123","display_name":"Иван Петров"}` | Создать пользователя |
| `PATCH` | `/api/admin/users/{id}` | `{"display_name":"Новое имя"}` или `{"password":"newpass"}` | Изменить |
| `DELETE` | `/api/admin/users/{id}` | — | Удалить (нельзя удалить себя) |

Предзаданные пользователи:
- `analyst1` / `search123` / Аналитик 1
- `analyst2` / `search123` / Аналитик 2
- `admin` / `admin123` / Администратор

### Управление поисковыми задачами

| Метод | URL | Описание |
|-------|-----|----------|
| `GET` | `/api/admin/tasks` | Список всех задач с размерами данных |
| `DELETE` | `/api/admin/tasks/cleanup?older_than_days=90` | Удалить задачи (и файлы) старше N дней |

Ответ `GET /api/admin/tasks`:
```json
[
  {
    "id": 1,
    "session_id": "uuid...",
    "status": "completed",
    "search_type": "events",
    "file_path": "search_1.xlsx",
    "created_at": "2026-04-02T18:53:00",
    "completed_at": "2026-04-02T19:01:00",
    "result_size_bytes": 45230
  }
]
```

### Прочие endpoint'ы

| Метод | URL | Описание |
|-------|-----|----------|
| `GET` | `/api/health` | Проверка работоспособности |
| `GET` | `/api/sessions` | Список сессий текущего пользователя |
| `GET` | `/api/sessions/{id}/messages` | Сообщения сессии |
| `GET` | `/api/sessions/{id}/status` | Есть ли running-задачи в сессии |
| `GET` | `/api/files/{id}` | Скачать файл (Excel/DOCX) по ID задачи |

## Архитектура

```
Frontend (React + Vite)  →  Backend (FastAPI)  →  z.ai GLM-5.1 (LLM)
                                                →  Parallel AI (поиск)
                                                →  SQLite (данные)
```

- **LLM**: z.ai GLM-5.1 через coding plan endpoint. Fallback: GLM-4.7
- **Поиск**: Parallel Task API. Процессоры: core (1-5 мин), pro (3-9 мин), ultra (5-25 мин)
- **Файлы**: Excel (openpyxl), DOCX (python-docx). Хранятся в `backend/data/`
- **Polling**: Background task каждые 60 сек проверяет running-задачи в Parallel API
- **Frontend polling**: Каждые 12 сек проверяет новые сообщения если есть running-задачи

## Обслуживание

### Очистка старых данных

```
DELETE /api/admin/tasks/cleanup?older_than_days=90
Authorization: Bearer <admin_token>
```

Удаляет задачи и сгенерированные файлы старше указанного срока.

### Резервное копирование

Основные данные:
- `backend/data/search_assistant.db` — SQLite база (пользователи, сессии, сообщения, задачи)
- `backend/data/*.xlsx`, `backend/data/*.docx` — сгенерированные отчёты
- `.env` — конфигурация с ключами

### Мониторинг

- `GET /api/health` — проверка что backend работает
- Логи uvicorn в stdout (docker logs)
