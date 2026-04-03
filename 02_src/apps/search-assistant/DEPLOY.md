# Инструкция по развёртыванию — Поисковый ассистент

## Требования к серверу

- Docker и Docker Compose
- Минимум 2 ГБ RAM
- Порт 3000 (или любой другой, настраивается)

## Структура файлов для развёртывания

```
search-assistant/
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   └── app/              ← код backend
├── frontend/
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── package.json
│   ├── package-lock.json
│   ├── index.html
│   ├── tsconfig*.json
│   ├── vite.config.ts
│   ├── postcss.config.js
│   ├── components.json
│   ├── public/           ← статичные файлы (картинки)
│   └── src/              ← код frontend
├── docker-compose.yml
├── .env                  ← API-ключи (создать из .env.example)
└── .env.example
```

## Шаги развёртывания

### 1. Скопировать файлы на сервер

Скопируйте папку `search-assistant/` на сервер любым удобным способом (scp, rsync, git).

**Не нужно копировать:**
- `backend/venv/` (виртуальное окружение Python)
- `backend/data/` (создастся автоматически)
- `frontend/node_modules/` (установятся при сборке)
- `frontend/dist/` (соберётся при сборке)

### 2. Настроить .env

```bash
cd /path/to/search-assistant
cp .env.example .env
nano .env
```

Заполните:
```
ZAI_API_KEY=ваш_ключ_z.ai
PARALLEL_API_KEY=ваш_ключ_parallel
JWT_SECRET=любая_случайная_строка_для_production
DATABASE_URL=sqlite:///./data/search_assistant.db
```

**Файл .env кладётся в корень папки `search-assistant/`** — рядом с `docker-compose.yml`.

### 3. Запустить

```bash
docker-compose up -d --build
```

Первый запуск займёт 2-3 минуты (сборка образов). Последующие — несколько секунд.

### 4. Проверить

```bash
# Проверка backend
curl http://localhost:3000/api/health
# Ожидаемый ответ: {"status":"ok"}

# Логи
docker-compose logs -f
```

Приложение доступно по адресу: `http://<адрес_сервера>:3000`

## Управление

```bash
# Остановить
docker-compose down

# Перезапустить
docker-compose restart

# Обновить (после изменения кода)
docker-compose up -d --build

# Логи backend
docker-compose logs -f backend

# Логи frontend
docker-compose logs -f frontend
```

## Данные

Данные хранятся в Docker volume `search-assistant_backend-data`:
- `search_assistant.db` — SQLite база (пользователи, сессии, поиски)
- `*.xlsx`, `*.docx` — сгенерированные отчёты

Для резервного копирования:
```bash
docker cp $(docker-compose ps -q backend):/app/data ./backup_data
```

## Смена порта

По умолчанию — порт 3000. Для изменения добавьте в `.env`:
```
PORT=8080
```

Или отредактируйте `docker-compose.yml` → `ports: "НУЖНЫЙ_ПОРТ:80"`.

## Предзаданные пользователи

При первом запуске создаются:
- `analyst1` / `search123`
- `analyst2` / `search123`
- `admin` / `admin123`

Управление пользователями — через Admin API (см. ADMIN_GUIDE.md).
