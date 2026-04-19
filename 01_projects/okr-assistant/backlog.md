# Backlog — OKR Assistant

| ID  | Название | Приоритет | Статус | Дата начала | Дата завершения |
|-----|----------|-----------|--------|-------------|-----------------|
| T1  | Backend scaffold + модели + auth + contours CRUD | High | Выполнена | 2026-04-19 | 2026-04-19 |
| T2  | Frontend scaffold + API + auth + routing + Login | High | Выполнена | 2026-04-19 | 2026-04-19 |
| T3  | System prompt методологии + TOOLS schema | High | Выполнена | 2026-04-19 | 2026-04-19 |
| T4  | Backend chat SSE + LLM pipeline + tools impl + export xlsx | High | Выполнена | 2026-04-19 | 2026-04-19 |
| T5  | Frontend workspace + компоненты + SSE-подписка | High | Выполнена | 2026-04-19 | 2026-04-19 |
| T6  | Интеграционный прогон в браузере (chrome-devtools) | High | Выполнена | 2026-04-19 | 2026-04-19 |
| T7  | Docker + docker-compose + README + backlog | Medium | Выполнена | 2026-04-19 | 2026-04-19 |

## Блокеры

_Нет._

## Результаты POC

- Боевой прогон сценария (login → создание контура → диалог → `set_context` + `upsert_objective` + `upsert_key_result` + `upsert_initiative` + `set_phase` → экспорт xlsx → reload) успешно пройден с реальным z.ai GLM-5.1.
- Ассистент методологически корректно различает initiative от outcome (проверено: «редизайн pricing-страницы» → «конверсия 4% → 7%»).
- Конфиги `docker-compose.yml` + Dockerfile'ы (multi-stage фронт, python-slim бэк) + `nginx.conf` с SSE-friendly `/api`-прокси написаны по рабочему шаблону search-assistant. Backend экспонируется только внутри compose-сети, frontend публикуется на `:3000`. Volume `okr_data` сохраняет SQLite и xlsx между пересборками. Полный `docker-compose up --build` не прогнан в текущей сессии — Docker Desktop на машине отсутствует; прогон остаётся за пользователем.
