# Cowork Assistant — Implementation Plan (Increment 2)

> REQUIRED SUB-SKILL: superpowers:subagent-driven-development.

**Goal:** Перевести чат-историю с браузерного `localStorage` на диск в `.cowork/dialogues/<id>.md` по концепции §7.1–7.2. После этого инкремента reload вкладки восстанавливает историю из файлов, а пользователь может читать/редактировать диалоги руками в любом редакторе.

**Architecture:**
- Backend получает новый сервис `services/dialogues.py`: резолвер пути (`paths[0]/.cowork/dialogues/...` для доменов с primary folder, `%APPDATA%\cowork-assistant\dialogues\...` для доменов без path), парсер markdown, append-только писатель.
- `POST /api/chat/{id}` дополнительно пишет user-сообщение перед стримом и assistant-сообщение (или ошибку) в `finally`-блоке.
- Новый `GET /api/chat/{id}/history` отдаёт `ChatMessage[]`.
- Frontend: `useDomainChat` читает историю через API на mount вместо `localStorage`, перестаёт писать в `localStorage`.

**Tech:** без новых зависимостей. Все файловые операции через `pathlib`. Тесты — pytest с `tmp_path`, реальный диск.

**Previous HEAD:** `1e0951c` (Инкремент 1 закрыт).

---

## Markdown-формат диалога

Файл `<domain_id>.md` в `.cowork/dialogues/` или в APPDATA:

```markdown
---
domain_id: economic-magazine
created_at: 2026-04-19T22:45:00Z
schema_version: 1
---

## user · 2026-04-19T22:45:00Z
привет одним словом

## assistant · 2026-04-19T22:45:02Z
Привет.

## user · 2026-04-19T22:50:10Z
ещё одно слово, но длиннее

## assistant · 2026-04-19T22:50:15Z
Многострочный
ответ тоже работает —
строки сохраняются как есть.
```

- Фронт-матер между двумя `---` в первой строке. Обязательные поля: `domain_id`, `created_at`, `schema_version`.
- Каждое сообщение — заголовок `## <role> · <ISO-8601>` + любой текст до следующего `## ` (или EOF).
- `<role>` может быть только `user` или `assistant`.
- Timestamp в заголовке — UTC, формат `YYYY-MM-DDTHH:MM:SSZ` (без дробной части секунд).
- Append-only: новые сообщения дописываются в конец, существующие не меняются.

## Path resolution

```python
def resolve_dialogue_path(domain: Domain, app_data_dir: Path) -> Path:
    if domain.paths:
        return Path(domain.paths[0].path) / ".cowork" / "dialogues" / f"{domain.id}.md"
    return app_data_dir / "dialogues" / f"{domain.id}.md"
```

Sketches (`infopole`, `communications`) не имеют chat UI → история для них не ведётся, endpoint отдаст пустой массив.

## Settings

Добавить в `backend/app/settings.py`:
```python
APP_DATA_DIR: str = str(Path(os.environ.get("APPDATA", Path.home() / "AppData" / "Roaming")) / "cowork-assistant")
```

(На Windows — `%APPDATA%\cowork-assistant\`. На других ОС fallback в `~/AppData/Roaming/cowork-assistant/`, для Unix-CI вызывающие тесты могут переопределить через `tmp_path`.)

---

## Task 2.1: Backend — dialogues service (path resolver, parser, writer, tests)

**Files:**
- Modify: `02_src/apps/cowork-assistant/backend/app/settings.py` — добавить `APP_DATA_DIR`
- Create: `02_src/apps/cowork-assistant/backend/app/services/dialogues.py`
- Create: `02_src/apps/cowork-assistant/backend/tests/test_dialogues.py`

### Step 1: `app/settings.py` — добавить поле

Добавить в класс `Settings` после `CORS_ORIGIN`:
```python
import os
# at top of file:
# (already has: from pathlib import Path)
# (already has: from pydantic_settings import BaseSettings, SettingsConfigDict)

# внутри класса Settings:
APP_DATA_DIR: str = str(
    Path(os.environ.get("APPDATA", Path.home() / "AppData" / "Roaming")) / "cowork-assistant"
)
```

И `import os` в верхней части файла.

### Step 2: `app/services/dialogues.py` — полная реализация

```python
from __future__ import annotations

import re
from datetime import datetime, timezone
from pathlib import Path

from app.services.config_loader import Domain

_HEADER_RE = re.compile(r"^##\s+(user|assistant)\s+·\s+(\S+)\s*$")
_FRONTMATTER_FENCE = "---"


def _now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def resolve_dialogue_path(domain: Domain, app_data_dir: Path) -> Path:
    """Where the dialogue markdown for this domain lives."""
    if domain.paths:
        return Path(domain.paths[0].path) / ".cowork" / "dialogues" / f"{domain.id}.md"
    return app_data_dir / "dialogues" / f"{domain.id}.md"


def read_history(path: Path) -> list[dict]:
    """
    Read and parse a dialogue markdown file.
    Returns list of dicts {role, text, ts} where ts is unix ms if the header timestamp
    parses, else None.
    Missing or empty files → [].
    """
    if not path.exists():
        return []
    content = path.read_text(encoding="utf-8")
    if not content.strip():
        return []

    lines = content.split("\n")
    # skip frontmatter if present
    i = 0
    if lines and lines[0].strip() == _FRONTMATTER_FENCE:
        i = 1
        while i < len(lines) and lines[i].strip() != _FRONTMATTER_FENCE:
            i += 1
        i += 1  # skip closing fence

    messages: list[dict] = []
    current_role: str | None = None
    current_ts: str | None = None
    current_text: list[str] = []

    def flush():
        if current_role is None:
            return
        text = "\n".join(current_text).strip("\n")
        ts_ms = _iso_to_ms(current_ts) if current_ts else None
        messages.append({"role": current_role, "text": text, "ts": ts_ms})

    while i < len(lines):
        line = lines[i]
        m = _HEADER_RE.match(line)
        if m:
            flush()
            current_role = m.group(1)
            current_ts = m.group(2)
            current_text = []
        elif current_role is not None:
            current_text.append(line)
        i += 1
    flush()
    return messages


def _iso_to_ms(iso: str) -> int | None:
    try:
        dt = datetime.strptime(iso, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
        return int(dt.timestamp() * 1000)
    except (ValueError, TypeError):
        return None


def append_message(path: Path, domain_id: str, role: str, text: str) -> None:
    """
    Append a single message block to the dialogue file.
    Creates parent dirs and frontmatter on first write.
    """
    assert role in ("user", "assistant"), f"invalid role: {role}"
    path.parent.mkdir(parents=True, exist_ok=True)
    now = _now_iso()
    block = f"\n## {role} · {now}\n{text}\n"
    if not path.exists() or path.stat().st_size == 0:
        header = (
            f"{_FRONTMATTER_FENCE}\n"
            f"domain_id: {domain_id}\n"
            f"created_at: {now}\n"
            f"schema_version: 1\n"
            f"{_FRONTMATTER_FENCE}\n"
        )
        with path.open("w", encoding="utf-8") as f:
            f.write(header)
            f.write(block)
    else:
        with path.open("a", encoding="utf-8") as f:
            f.write(block)
```

### Step 3: `tests/test_dialogues.py`

```python
from pathlib import Path

import pytest

from app.services.config_loader import Domain, FolderChip
from app.services.dialogues import append_message, read_history, resolve_dialogue_path


def make_domain_with_paths(id_: str, path: str) -> Domain:
    return Domain(id=id_, kind="project", name=id_, paths=[FolderChip(label=path, path=path, kind="code")])


def make_domain_no_paths(id_: str) -> Domain:
    return Domain(id=id_, kind="global", name=id_)


def test_resolve_with_paths(tmp_path: Path):
    d = make_domain_with_paths("economic-magazine", str(tmp_path))
    result = resolve_dialogue_path(d, tmp_path / "appdata")
    assert result == tmp_path / ".cowork" / "dialogues" / "economic-magazine.md"


def test_resolve_without_paths(tmp_path: Path):
    d = make_domain_no_paths("global-assistant")
    result = resolve_dialogue_path(d, tmp_path)
    assert result == tmp_path / "dialogues" / "global-assistant.md"


def test_read_missing_returns_empty(tmp_path: Path):
    assert read_history(tmp_path / "nope.md") == []


def test_append_then_read_one(tmp_path: Path):
    p = tmp_path / "dlg.md"
    append_message(p, "test-domain", "user", "привет")
    msgs = read_history(p)
    assert len(msgs) == 1
    assert msgs[0]["role"] == "user"
    assert msgs[0]["text"] == "привет"
    assert msgs[0]["ts"] is not None and msgs[0]["ts"] > 0


def test_append_two_messages_preserves_order(tmp_path: Path):
    p = tmp_path / "dlg.md"
    append_message(p, "test-domain", "user", "вопрос")
    append_message(p, "test-domain", "assistant", "ответ")
    msgs = read_history(p)
    assert [m["role"] for m in msgs] == ["user", "assistant"]
    assert [m["text"] for m in msgs] == ["вопрос", "ответ"]


def test_multiline_text_preserved(tmp_path: Path):
    p = tmp_path / "dlg.md"
    text = "строка один\nстрока два\n\nстрока четыре"
    append_message(p, "test-domain", "assistant", text)
    msgs = read_history(p)
    assert len(msgs) == 1
    assert msgs[0]["text"] == text


def test_frontmatter_written_on_first_append(tmp_path: Path):
    p = tmp_path / "dlg.md"
    append_message(p, "my-domain", "user", "hi")
    content = p.read_text(encoding="utf-8")
    assert content.startswith("---\n")
    assert "domain_id: my-domain" in content
    assert "schema_version: 1" in content


def test_frontmatter_not_duplicated_on_subsequent_appends(tmp_path: Path):
    p = tmp_path / "dlg.md"
    append_message(p, "x", "user", "a")
    append_message(p, "x", "assistant", "b")
    append_message(p, "x", "user", "c")
    content = p.read_text(encoding="utf-8")
    # frontmatter fence appears exactly twice (open + close)
    assert content.count("---\n") == 2
    msgs = read_history(p)
    assert [m["text"] for m in msgs] == ["a", "b", "c"]


def test_parent_dirs_created(tmp_path: Path):
    p = tmp_path / "deep" / "nested" / "dir" / "dlg.md"
    append_message(p, "x", "user", "hi")
    assert p.exists()


def test_file_with_only_frontmatter_returns_empty(tmp_path: Path):
    p = tmp_path / "dlg.md"
    p.write_text("---\ndomain_id: x\ncreated_at: 2026-04-19T22:00:00Z\nschema_version: 1\n---\n", encoding="utf-8")
    assert read_history(p) == []


def test_manual_edit_survives_round_trip(tmp_path: Path):
    p = tmp_path / "dlg.md"
    append_message(p, "x", "user", "original")
    # simulate user hand-editing the file
    content = p.read_text(encoding="utf-8")
    edited = content.replace("original", "edited by hand")
    p.write_text(edited, encoding="utf-8")
    msgs = read_history(p)
    assert msgs[0]["text"] == "edited by hand"
```

### Step 4: Run tests

```bash
cd "D:/_workspace/ai-assistants/02_src/apps/cowork-assistant/backend" && venv/Scripts/python.exe -m pytest tests/test_dialogues.py -v
```

Expected: 10 passed.

Также прогнать ВСЕ тесты, убедиться, что Inc 1 не сломался:
```bash
cd "D:/_workspace/ai-assistants/02_src/apps/cowork-assistant/backend" && venv/Scripts/python.exe -m pytest -v
```
Expected: 23 passed (13 из Inc 1 + 10 новых).

### Step 5: Commit

```bash
cd "D:/_workspace/ai-assistants" && git add 02_src/apps/cowork-assistant/backend/app/settings.py 02_src/apps/cowork-assistant/backend/app/services/dialogues.py 02_src/apps/cowork-assistant/backend/tests/test_dialogues.py && git commit -m "feat(cowork-assistant/backend): dialogues service (path resolver, markdown reader/writer) + tests"
```

---

## Task 2.2: Backend — wire dialogues into chat endpoint, add GET /history

**Files:**
- Modify: `02_src/apps/cowork-assistant/backend/app/api/chat.py` — пишем в disk в SSE-генераторе + новый endpoint
- Modify: `02_src/apps/cowork-assistant/backend/tests/test_chat_endpoint.py` — добавить тесты истории

### Step 1: Rewrite `backend/app/api/chat.py`

Полная новая версия (заменить файл целиком):

```python
from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import AsyncGenerator

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from app.api.domains import get_config
from app.services.chat import stream_domain_chat
from app.services.config_loader import CoworkConfig, Domain
from app.services.dialogues import append_message, read_history, resolve_dialogue_path
from app.settings import settings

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


def dialogue_path_for(domain: Domain) -> Path:
    return resolve_dialogue_path(domain, Path(settings.APP_DATA_DIR))


async def sse_stream(
    domain: Domain,
    messages: list[ChatMessage],
    dlg_path: Path,
) -> AsyncGenerator[bytes, None]:
    # 1) persist the latest user message before streaming starts
    last_user = next((m for m in reversed(messages) if m.role == "user"), None)
    if last_user:
        try:
            append_message(dlg_path, domain.id, "user", last_user.text)
        except Exception:
            logger.exception("failed to persist user message for domain %s", domain.id)

    user_messages = [{"role": m.role, "content": m.text} for m in messages]
    accumulated = ""
    error_message: str | None = None
    try:
        async for chunk in stream_domain_chat(domain, user_messages):
            event_type = chunk.pop("type")
            if event_type == "text_delta":
                accumulated += chunk.get("content", "")
            elif event_type == "error":
                error_message = chunk.get("message") or "unknown error"
            payload = json.dumps(chunk, ensure_ascii=False)
            yield f"event: {event_type}\ndata: {payload}\n\n".encode("utf-8")
    finally:
        # 2) persist assistant message on any exit (done, error, client-disconnect)
        final_text = accumulated
        if error_message:
            prefix = (accumulated + "\n\n") if accumulated else ""
            final_text = f"{prefix}⚠️ {error_message}"
        if final_text:
            try:
                append_message(dlg_path, domain.id, "assistant", final_text)
            except Exception:
                logger.exception("failed to persist assistant message for domain %s", domain.id)


@router.post("/{domain_id}")
async def chat(
    domain_id: str,
    req: ChatRequest,
    cfg: CoworkConfig = Depends(get_config),
):
    domain = find_domain(domain_id, cfg)
    dlg_path = dialogue_path_for(domain)
    return StreamingResponse(
        sse_stream(domain, req.messages, dlg_path),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.get("/{domain_id}/history")
def chat_history(
    domain_id: str,
    cfg: CoworkConfig = Depends(get_config),
) -> list[dict]:
    domain = find_domain(domain_id, cfg)
    return read_history(dialogue_path_for(domain))
```

### Step 2: Update `backend/tests/test_chat_endpoint.py`

Добавить новые тесты + обеспечить изоляцию (существующий тест пишет в реальный APPDATA → надо переопределить на tmp_path). Полный новый файл:

```python
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.settings import settings


@pytest.fixture(autouse=True)
def isolated_app_data(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """Redirect APP_DATA_DIR into a tmp location so real APPDATA stays clean."""
    monkeypatch.setattr(settings, "APP_DATA_DIR", str(tmp_path / "app-data"))
    yield


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)


def test_chat_unknown_domain_404(client: TestClient):
    r = client.post(
        "/api/chat/nonexistent",
        json={"messages": [{"role": "user", "text": "hi"}]},
    )
    assert r.status_code == 404


def test_chat_history_empty_for_unseen_domain(client: TestClient):
    r = client.get("/api/chat/global-assistant/history")
    assert r.status_code == 200
    assert r.json() == []


def test_chat_history_unknown_domain_404(client: TestClient):
    r = client.get("/api/chat/nonexistent/history")
    assert r.status_code == 404


def test_chat_known_domain_streams_and_persists(client: TestClient):
    """Реальный z.ai, но в изолированный tmp для истории."""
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

    # after the stream ends, history should have user + assistant
    h = client.get("/api/chat/global-assistant/history")
    assert h.status_code == 200
    data = h.json()
    assert len(data) == 2, f"expected 2 msgs, got {data}"
    assert data[0]["role"] == "user"
    assert data[0]["text"] == "ответь одним словом: привет"
    assert data[1]["role"] == "assistant"
    assert len(data[1]["text"]) > 0
```

### Step 3: Run tests

```bash
cd "D:/_workspace/ai-assistants/02_src/apps/cowork-assistant/backend" && venv/Scripts/python.exe -m pytest tests/test_chat_endpoint.py -v
```

Expected: 4 passed.

Full suite:
```bash
cd "D:/_workspace/ai-assistants/02_src/apps/cowork-assistant/backend" && venv/Scripts/python.exe -m pytest -v
```

Expected: 25 passed (10 dialogues + 13 Inc 1, minus 2 старых chat_endpoint теста теперь 4, итого 10+3+1+2+4+5 = 25).

Подсчитать самому после прогона — точное число должно совпасть, сделать «25» ориентиром и поправить отчёт при отклонении.

### Step 4: Smoke — проверить, что диалог реально пишется в APPDATA (на своей машине)

```bash
cd "D:/_workspace/ai-assistants/02_src/apps/cowork-assistant/backend" && venv/Scripts/python.exe -m uvicorn app.main:app --port 8000 &
sleep 2

curl -N -s -X POST http://localhost:8000/api/chat/global-assistant -H "Content-Type: application/json" -d '{"messages":[{"role":"user","text":"проверка диска"}]}' | head -c 500
echo ""

# Выясни путь файла:
ls "$APPDATA/cowork-assistant/dialogues/" 2>/dev/null || ls "C:/Users/$USER/AppData/Roaming/cowork-assistant/dialogues/"
cat "$APPDATA/cowork-assistant/dialogues/global-assistant.md" 2>/dev/null || cat "C:/Users/$USER/AppData/Roaming/cowork-assistant/dialogues/global-assistant.md"
```

Expected: файл существует, содержит frontmatter + user + assistant блоки.

Тем же curl'ом: `GET http://localhost:8000/api/chat/global-assistant/history` возвращает те же 2 сообщения.

Прибей uvicorn. Затем **удали** тестовый файл, чтобы не засорять APPDATA пользователя:
```bash
rm -f "$APPDATA/cowork-assistant/dialogues/global-assistant.md"
```

### Step 5: Commit

```bash
cd "D:/_workspace/ai-assistants" && git add 02_src/apps/cowork-assistant/backend/app/api/chat.py 02_src/apps/cowork-assistant/backend/tests/test_chat_endpoint.py && git commit -m "feat(cowork-assistant/backend): persist chat to disk + GET /api/chat/{id}/history"
```

---

## Task 2.3: Frontend — useDomainChat reads history from server, drops localStorage

**Files:**
- Modify: `02_src/apps/cowork-assistant/frontend/src/api/client.ts` — добавить `fetchHistory`
- Modify: `02_src/apps/cowork-assistant/frontend/src/hooks/useDomainChat.ts` — без localStorage

### Step 1: Добавить `fetchHistory` в `src/api/client.ts`

Найти существующий файл и добавить функцию сразу после `fetchDomains`:

```ts
export async function fetchHistory(domainId: string): Promise<ChatMessage[]> {
  const r = await fetch(`${BASE}/api/chat/${encodeURIComponent(domainId)}/history`);
  if (!r.ok) throw new Error(`GET /api/chat/${domainId}/history failed: ${r.status}`);
  return r.json();
}
```

### Step 2: Переписать `src/hooks/useDomainChat.ts` целиком

```ts
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChatMessage } from '@/types/domain';
import { fetchHistory, streamChat } from '@/api/client';

export function useDomainChat(domainId: string) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streaming, setStreaming] = useState(false);
  const cancelRef = useRef<(() => void) | null>(null);

  // load history from disk on mount / domainId change
  useEffect(() => {
    let alive = true;
    fetchHistory(domainId)
      .then((h) => {
        if (alive) setMessages(h);
      })
      .catch(() => {
        if (alive) setMessages([]);
      });
    return () => {
      alive = false;
    };
  }, [domainId]);

  const send = useCallback(
    (text: string) => {
      if (streaming) return;
      const userMsg: ChatMessage = { role: 'user', text, ts: Date.now() };
      const assistantMsg: ChatMessage = { role: 'assistant', text: '', ts: Date.now() };
      setMessages((prev) => [...prev, userMsg, assistantMsg]);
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

Удалены: `loadHistory`, `saveHistory`, `KEY`, второй `useEffect` с `saveHistory` — всё про localStorage.

### Step 3: Typecheck + build

```bash
cd "D:/_workspace/ai-assistants/02_src/apps/cowork-assistant/frontend" && npm run typecheck && npm run build 2>&1 | tail -10
```

Expected: 0 ошибок, build clean.

### Step 4: Commit

```bash
cd "D:/_workspace/ai-assistants" && git add 02_src/apps/cowork-assistant/frontend/src/api/client.ts 02_src/apps/cowork-assistant/frontend/src/hooks/useDomainChat.ts && git commit -m "feat(cowork-assistant/frontend): load chat history from server, drop localStorage"
```

---

## Task 2.4: E2E verification

Контроллер сам выполняет через chrome-devtools MCP.

Шаги:
1. Освободить порт 5173 от okr-assistant (если держит), запустить backend + cowork Vite.
2. Открыть `http://localhost:5173/`.
3. Клик по `economic-magazine`. В focus-chat отправить «напиши одно слово: тест».
4. Дождаться ответа. Проверить: на диске появился `D:\_workspace\economic-magazine\.cowork\dialogues\economic-magazine.md` с frontmatter + user + assistant.
5. Reload страницы (navigate type=reload). После загрузки клик по `economic-magazine`. Проверить, что история из 2 сообщений отображается БЕЗ нового user-ввода — значит загрузилась с сервера (т.е. из диска).
6. Проверить, что localStorage пуст: в DevTools evaluate_script `localStorage.length`. Expected: 0, либо нет ключей, начинающихся с `cowork.chat.`.
7. Console ошибки (кроме favicon 404) — нет.
8. Killcommit не требуется — это верификация.

Если `D:\_workspace\economic-magazine\` не существует на машине пользователя (проверить `ls D:/_workspace/ | grep economic`), то использовать ai-assistants вместо economic-magazine — у ai-assistants точно есть primary folder.

---

## Self-Review

**Spec coverage check:**
- §1 цель (диск вместо localStorage) → Task 2.1 (сервис) + 2.2 (endpoints) + 2.3 (frontend) + 2.4 (E2E).
- Формат markdown → Task 2.1 `append_message` + `read_history`.
- Path resolution (paths[0] или APPDATA) → Task 2.1 `resolve_dialogue_path` + 2.2 `dialogue_path_for`.
- GET /history → Task 2.2.
- Frontend переключение → Task 2.3 с удалением localStorage.
- Sketches без chat → сервер вернёт пустой массив, endpoint отработает; клиент не сломается.

**Placeholder check:** нет TODO/TBD, весь код инлайнами.

**Type consistency:** `ChatMessage` на фронте остаётся `{role, text, ts?}`; сервер отдаёт `list[dict]` с теми же полями (`ts` как `number | null`). Если строгая типизация frontend падает — использовать safe cast.

---

*Конец плана Инкремента 2.*
