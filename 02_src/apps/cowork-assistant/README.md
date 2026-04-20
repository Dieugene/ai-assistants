# cowork-assistant

Локальный desktop-ассистент: Home canvas с панелями-доменами, чат через z.ai, чтение папок `D:\_workspace\`.

## Dev

Backend (localhost:8742):
```
cd backend && venv/Scripts/python.exe -m uvicorn app.main:app --reload --port 8742
```

Frontend (localhost:8743):
```
cd frontend && npm run dev
```

`.env` копируется из `../search-assistant/.env` — нужны только `ZAI_API_KEY`.
