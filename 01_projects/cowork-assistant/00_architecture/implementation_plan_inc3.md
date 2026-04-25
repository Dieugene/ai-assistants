# Cowork Assistant — Implementation Plan (Increment 3)

> REQUIRED SUB-SKILL: superpowers:subagent-driven-development.

**Goal:** Убрать `cowork.config.json` как source of truth. Заменить его на реестр манифестов доменов на диске — в `.cowork/manifest.json` внутри primary folder (для folder-attached доменов) и в `%APPDATA%\cowork-assistant\domains\<id>\manifest.json` (для config-only). Пользователь видит тот же Home, но данные теперь на диске. Это фундамент для Инкрементов 4 (универсальный focus) и 5 (создание доменов через LLM tool-use).

**Architecture:**
- Новый сервис `services/registry.py` — рекурсивный скан двух источников (APPDATA + каждый workspace root), сборка списка `Domain` с `parent_id`-иерархией.
- `services/config_loader.py` → переименовать в `services/manifest.py`, эволюционировать `Domain` Pydantic-модель: добавить `parent_id`, `order`, `created_at`, `created_via_skill`, `schema_version`. Удалить `CoworkConfig` (больше не нужна).
- `/api/domains` читает через registry.
- Один раз миграция `cowork.config.json` → 9 манифестов (скрипт, запустится вручную под моим надзором).
- `DELETE /api/domains/{id}` для тест-ресета (удаляет ТОЛЬКО файл manifest.json, строго валидирует путь).
- Frontend не трогаем — контракт `/api/domains` тот же.

**Tech:** без новых зависимостей. Все файловые операции через `pathlib`. Тесты — pytest с `tmp_path`.

**Previous HEAD:** `4fbcc1c` (порты 8742/8743).

---

## Формат манифеста

Единый для folder-attached и config-only:

```json
{
  "schema_version": 1,
  "id": "economic-magazine",
  "kind": "project",
  "name": "economic-magazine",
  "continuity": "...",
  "systemPrompt": "...",
  "parent_id": null,
  "paths": [
    { "label": "D:\\_workspace\\economic-magazine", "path": "D:\\_workspace\\economic-magazine", "kind": "code" },
    { "label": "D:\\_storage\\039_elib", "path": "D:\\_storage\\039_elib", "kind": "docs" }
  ],
  "github": "https://github.com/Dieugene/economic-magazine",
  "deploys": [{ "label": "vtei.ru", "url": "https://vtei.ru" }],
  "sessions": ["vte-api-spec"],
  "stale": false,
  "subtitle": null,
  "items": [],
  "order": 30,
  "created_at": "2026-04-19T23:00:00Z",
  "created_via_skill": "migration-from-fixture"
}
```

**Размещение:**
- Если manifest лежит в `<path>\.cowork\manifest.json`, где `<path>` валидна в `paths[0]` — это folder-attached.
- Если manifest лежит в `%APPDATA%\cowork-assistant\domains\<id>\manifest.json` — это config-only.
- Registry читает оба места, мёржит, возвращает массив Domain.

**Порядок в UI:** по полю `order` (ascending). При миграции назначаем 10, 20, 30, ... чтобы user мог потом вставлять промежуточные значения без переиндексации.

**Sub-domains:** обычные манифесты с `parent_id: "<parent-id>"`. Registry строит `children` из `parent_id`-связей при сборке. Сам manifest суб-домена лежит в его собственном `<primary_path>\.cowork\manifest.json` (либо в APPDATA, если у суба нет primary path).

**Рекурсивный скан:** registry рекурсивно обходит каждый workspace root, находит все `.cowork\manifest.json` на любой глубине. Это поддерживает и суб-проекты монорепо (типа `D:\_workspace\ai-assistants\01_projects\cowork-assistant`).

## Safety

- **Registry пишет только:** `<path>\.cowork\manifest.json` (где `<path>` — primary path домена) и `%APPDATA%\cowork-assistant\domains\<id>\manifest.json`.
- **DELETE endpoint удаляет только:** `manifest.json` по одному из этих двух шаблонов. Перед удалением проверяет соответствие шаблону + что путь действительно существует и является файлом.
- Создание `.cowork\` подпапки — единственная мутация директории, которая делается. Никакие другие файлы в primary folder не трогаются.
- Перед ЛЮБЫМ удалением manifest'а в рамках миграции / тест-сброса — контроллер (я) показывает пользователю полный список путей и ждёт явного подтверждения.

## Settings

Добавить в `backend/app/settings.py`:
```python
WORKSPACE_ROOTS: list[str] = ["D:\\_workspace"]
```
(Так же как и раньше в `workspaces` из config.json, но теперь это настройка сервера, не данные домена.)

---

## Task 3.1: Backend — manifest model + registry service + tests

**Files:**
- Rename + modify: `02_src/apps/cowork-assistant/backend/app/services/config_loader.py` → `02_src/apps/cowork-assistant/backend/app/services/manifest.py`
- Create: `02_src/apps/cowork-assistant/backend/app/services/registry.py`
- Modify: `02_src/apps/cowork-assistant/backend/app/settings.py` — добавить `WORKSPACE_ROOTS`
- Create: `02_src/apps/cowork-assistant/backend/tests/test_manifest.py` (перенос релевантных тестов из test_config_loader.py)
- Create: `02_src/apps/cowork-assistant/backend/tests/test_registry.py`
- Delete: `02_src/apps/cowork-assistant/backend/tests/test_config_loader.py`

### Step 1: Новый файл `app/services/manifest.py`

Эволюционируем Pydantic-модели. `FolderChip`, `Deploy`, `SubDomain` (почти без изменений), новый `Domain`:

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
    """Deprecated — в новой модели sub-домены — обычные Domain с parent_id.
    Сохраняем временно, чтобы frontend не сломался; в будущем удалим."""
    id: str
    name: str
    continuity: str = ""
    session: str | None = None
    branch: str | None = None
    paths: list[FolderChip] = Field(default_factory=list)
    github: str | None = None


class Domain(BaseModel):
    schema_version: int = 1
    id: str
    kind: str  # 'global' | 'group' | 'project' | 'sketch'
    name: str
    continuity: str = ""
    systemPrompt: str | None = None
    parent_id: str | None = None
    paths: list[FolderChip] = Field(default_factory=list)
    github: str | None = None
    deploys: list[Deploy] = Field(default_factory=list)
    sessions: list[str] = Field(default_factory=list)
    sessionShared: str | None = None
    stale: bool = False
    subtitle: str | None = None
    items: list[Any] = Field(default_factory=list)
    order: int = 0
    created_at: str | None = None
    created_via_skill: str | None = None
    # заполняется registry при сборке (не хранится в JSON):
    children: list["SubDomain"] = Field(default_factory=list)


def read_manifest(path: Path) -> Domain | None:
    """Read and validate a manifest file. Returns None on error (logs it)."""
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
        return Domain.model_validate(raw)
    except Exception:
        return None


def write_manifest(path: Path, domain: Domain) -> None:
    """Write a manifest atomically with mkdir -p."""
    path.parent.mkdir(parents=True, exist_ok=True)
    # serialize without children (computed at read-time)
    data = domain.model_dump(exclude={"children"})
    tmp = path.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(path)
```

Удаляем класс `CoworkConfig` — он не нужен, registry возвращает просто `list[Domain]`.

### Step 2: `app/services/registry.py` — полностью новый

```python
from __future__ import annotations

import logging
from pathlib import Path

from app.services.manifest import Domain, SubDomain, read_manifest

logger = logging.getLogger(__name__)

_MANIFEST_NAME = "manifest.json"
_COWORK_DIR = ".cowork"


def scan_config_only(app_data_dir: Path) -> list[Domain]:
    """Scan %APPDATA%\\cowork-assistant\\domains\\<id>\\manifest.json."""
    domains_dir = app_data_dir / "domains"
    if not domains_dir.exists():
        return []
    results: list[Domain] = []
    for sub in sorted(domains_dir.iterdir()):
        if not sub.is_dir():
            continue
        manifest_file = sub / _MANIFEST_NAME
        if not manifest_file.exists():
            continue
        d = read_manifest(manifest_file)
        if d is not None:
            results.append(d)
        else:
            logger.warning("skipped malformed manifest: %s", manifest_file)
    return results


def scan_folder_attached(workspace_roots: list[str]) -> list[Domain]:
    """Recursively scan each workspace root for any <dir>/.cowork/manifest.json."""
    results: list[Domain] = []
    for root_str in workspace_roots:
        root = Path(root_str)
        if not root.exists():
            continue
        # rglob finds `.cowork/manifest.json` at any depth
        for manifest_file in root.rglob(f"{_COWORK_DIR}/{_MANIFEST_NAME}"):
            d = read_manifest(manifest_file)
            if d is not None:
                results.append(d)
            else:
                logger.warning("skipped malformed manifest: %s", manifest_file)
    return results


def assemble_tree(domains: list[Domain]) -> list[Domain]:
    """
    Given a flat list of domains (some with parent_id), return top-level domains
    (parent_id is None) with their `children` populated from sub-domain manifests.
    Each child is exposed as SubDomain shape (id, name, continuity, session, branch,
    paths, github) to preserve the existing frontend contract.
    """
    by_parent: dict[str | None, list[Domain]] = {}
    for d in domains:
        by_parent.setdefault(d.parent_id, []).append(d)

    top = sorted(by_parent.get(None, []), key=lambda d: d.order)
    for parent in top:
        kids = sorted(by_parent.get(parent.id, []), key=lambda d: d.order)
        parent.children = [
            SubDomain(
                id=c.id,
                name=c.name,
                continuity=c.continuity,
                session=(c.sessions[0] if c.sessions else None),
                branch=None,  # not persisted yet
                paths=c.paths,
                github=c.github,
            )
            for c in kids
        ]
    return top


def list_domains(app_data_dir: Path, workspace_roots: list[str]) -> list[Domain]:
    """Public entrypoint: scan both sources, build tree."""
    flat = scan_config_only(app_data_dir) + scan_folder_attached(workspace_roots)
    # dedupe by id — APPDATA wins only if absent in folder-attached
    seen: dict[str, Domain] = {}
    for d in flat:
        if d.id not in seen:
            seen[d.id] = d
        else:
            logger.warning("duplicate domain id %s — keeping first", d.id)
    return assemble_tree(list(seen.values()))
```

**Замечание про `children`:** текущий frontend ожидает `children: SubDomain[]` на group-доменах. Я сохраняю этот контракт — registry заполняет `children` при сборке, но в JSON-манифесте этого поля нет (он вычисляется). Поле `branch` в SubDomain пока проставляем `None` (в Inc 1 оно приходило из fixture статикой; позже добавим git-интроспекцию, это отдельная задача).

### Step 3: `app/settings.py` — добавить `WORKSPACE_ROOTS`

Добавить поле после `APP_DATA_DIR`:

```python
    WORKSPACE_ROOTS: list[str] = ["D:\\_workspace"]
```

### Step 4: `tests/test_manifest.py` — перенос и эволюция тестов из config_loader

```python
import json
from pathlib import Path

from app.services.manifest import Domain, read_manifest, write_manifest


def test_read_manifest_roundtrip(tmp_path: Path):
    p = tmp_path / "manifest.json"
    d = Domain(
        id="test",
        kind="project",
        name="test",
        continuity="x",
        parent_id=None,
        order=10,
    )
    write_manifest(p, d)
    loaded = read_manifest(p)
    assert loaded is not None
    assert loaded.id == "test"
    assert loaded.kind == "project"
    assert loaded.order == 10


def test_read_missing_returns_none(tmp_path: Path):
    assert read_manifest(tmp_path / "nope.json") is None


def test_read_malformed_returns_none(tmp_path: Path):
    p = tmp_path / "bad.json"
    p.write_text("not-json{", encoding="utf-8")
    assert read_manifest(p) is None


def test_write_is_atomic_no_tmp_left(tmp_path: Path):
    p = tmp_path / "m.json"
    d = Domain(id="a", kind="global", name="A")
    write_manifest(p, d)
    assert p.exists()
    assert not (p.parent / "m.json.tmp").exists()


def test_children_not_in_json(tmp_path: Path):
    """Manifest JSON must not contain `children` (computed at registry-read time)."""
    p = tmp_path / "m.json"
    d = Domain(id="a", kind="group", name="A")
    write_manifest(p, d)
    raw = json.loads(p.read_text(encoding="utf-8"))
    assert "children" not in raw


def test_parent_id_optional(tmp_path: Path):
    p = tmp_path / "m.json"
    d = Domain(id="a", kind="project", name="A", parent_id=None)
    write_manifest(p, d)
    loaded = read_manifest(p)
    assert loaded is not None
    assert loaded.parent_id is None
```

### Step 5: `tests/test_registry.py`

```python
from pathlib import Path

from app.services.manifest import Domain, write_manifest
from app.services.registry import list_domains


def _write(path: Path, **kwargs) -> None:
    d = Domain(**kwargs)
    write_manifest(path, d)


def test_empty_sources_returns_empty(tmp_path: Path):
    appdata = tmp_path / "appdata"
    ws = tmp_path / "workspace"
    ws.mkdir()
    assert list_domains(appdata, [str(ws)]) == []


def test_config_only_domain_found(tmp_path: Path):
    appdata = tmp_path / "appdata"
    _write(
        appdata / "domains" / "global-assistant" / "manifest.json",
        id="global-assistant",
        kind="global",
        name="Global Assistant",
        order=10,
    )
    result = list_domains(appdata, [])
    assert len(result) == 1
    assert result[0].id == "global-assistant"


def test_folder_attached_domain_found(tmp_path: Path):
    ws = tmp_path / "workspace"
    (ws / "proj").mkdir(parents=True)
    _write(
        ws / "proj" / ".cowork" / "manifest.json",
        id="proj",
        kind="project",
        name="proj",
        order=20,
    )
    result = list_domains(tmp_path / "appdata", [str(ws)])
    assert len(result) == 1
    assert result[0].id == "proj"


def test_ordering_respects_order_field(tmp_path: Path):
    appdata = tmp_path / "appdata"
    _write(appdata / "domains" / "b" / "manifest.json", id="b", kind="sketch", name="B", order=20)
    _write(appdata / "domains" / "a" / "manifest.json", id="a", kind="global", name="A", order=10)
    _write(appdata / "domains" / "c" / "manifest.json", id="c", kind="project", name="C", order=30)
    result = list_domains(appdata, [])
    assert [d.id for d in result] == ["a", "b", "c"]


def test_parent_id_builds_children(tmp_path: Path):
    ws = tmp_path / "workspace"
    (ws / "group").mkdir(parents=True)
    (ws / "group" / "sub1").mkdir(parents=True)
    _write(
        ws / "group" / ".cowork" / "manifest.json",
        id="group",
        kind="group",
        name="group",
        order=10,
    )
    _write(
        ws / "group" / "sub1" / ".cowork" / "manifest.json",
        id="sub1",
        kind="project",
        name="sub1",
        parent_id="group",
        order=10,
    )
    result = list_domains(tmp_path / "appdata", [str(ws)])
    top = [d for d in result if d.parent_id is None]
    assert len(top) == 1
    assert top[0].id == "group"
    assert len(top[0].children) == 1
    assert top[0].children[0].id == "sub1"


def test_missing_workspace_root_tolerated(tmp_path: Path):
    result = list_domains(tmp_path / "appdata", [str(tmp_path / "nope")])
    assert result == []


def test_malformed_manifest_skipped(tmp_path: Path):
    appdata = tmp_path / "appdata"
    bad_dir = appdata / "domains" / "broken"
    bad_dir.mkdir(parents=True)
    (bad_dir / "manifest.json").write_text("not-json{", encoding="utf-8")
    good_dir = appdata / "domains" / "good"
    _write(good_dir / "manifest.json", id="good", kind="global", name="Good", order=10)
    result = list_domains(appdata, [])
    assert [d.id for d in result] == ["good"]
```

### Step 6: Удалить `tests/test_config_loader.py`

```bash
rm "D:/_workspace/ai-assistants/02_src/apps/cowork-assistant/backend/tests/test_config_loader.py"
```

### Step 7: Запустить тесты

```bash
cd "D:/_workspace/ai-assistants/02_src/apps/cowork-assistant/backend" && venv/Scripts/python.exe -m pytest tests/test_manifest.py tests/test_registry.py -v
```

Expected: 6 manifest + 7 registry = 13 passed.

Full suite:
```bash
cd "D:/_workspace/ai-assistants/02_src/apps/cowork-assistant/backend" && venv/Scripts/python.exe -m pytest -v
```

После Task 3.1 ожидаем: был 26, убрали 5 config_loader, добавили 13 → **34 passed** в прогоне (но домены endpoint ещё смотрит в config.json → тесты домен-endpoint сломаются ДО Task 3.2; допустимо).

**Поэтому Task 3.1 фиксируем как «manifest+registry services + тесты к ним», и ВСЯ-прогонка тестов допускает часть красных после него.** Зелень полная после Task 3.2.

### Step 8: Commit

```bash
cd "D:/_workspace/ai-assistants" && git add 02_src/apps/cowork-assistant/backend/app/settings.py 02_src/apps/cowork-assistant/backend/app/services/manifest.py 02_src/apps/cowork-assistant/backend/app/services/registry.py 02_src/apps/cowork-assistant/backend/tests/test_manifest.py 02_src/apps/cowork-assistant/backend/tests/test_registry.py && git rm 02_src/apps/cowork-assistant/backend/app/services/config_loader.py 02_src/apps/cowork-assistant/backend/tests/test_config_loader.py && git commit -m "feat(cowork-assistant/backend): domain manifests + registry service (replaces config_loader)"
```

---

## Task 3.2: Backend — wire registry into /api/domains, fix downstream imports

**Files:**
- Modify: `02_src/apps/cowork-assistant/backend/app/api/domains.py` — использовать `list_domains` из registry
- Modify: `02_src/apps/cowork-assistant/backend/app/api/chat.py` — заменить импорт `config_loader` → `manifest`, `CoworkConfig` dependency → прямой `list_domains` call
- Modify: `02_src/apps/cowork-assistant/backend/app/api/shell.py` — то же
- Modify: `02_src/apps/cowork-assistant/backend/app/services/chat.py` — импорт из manifest
- Modify: `02_src/apps/cowork-assistant/backend/app/services/dialogues.py` — импорт из manifest
- Modify: `02_src/apps/cowork-assistant/backend/app/services/os_shell.py` — параметр `workspace_roots: list[str]` вместо `cfg`
- Modify: `02_src/apps/cowork-assistant/backend/tests/test_domains_endpoint.py` — исправить под новый источник
- Modify: `02_src/apps/cowork-assistant/backend/tests/test_chat_endpoint.py` — только импорт подправить
- Modify: `02_src/apps/cowork-assistant/backend/tests/test_shell.py` — исправить под новую сигнатуру

### Step 1: `app/api/domains.py` — упростить

```python
from __future__ import annotations

from pathlib import Path

from fastapi import APIRouter

from app.services.manifest import Domain
from app.services.registry import list_domains
from app.settings import settings

router = APIRouter(prefix="/api", tags=["domains"])


def get_domains() -> list[Domain]:
    return list_domains(Path(settings.APP_DATA_DIR), settings.WORKSPACE_ROOTS)


@router.get("/domains", response_model=list[Domain])
def list_domains_endpoint() -> list[Domain]:
    return get_domains()
```

**Убираем `Depends(get_config)` везде**, заменяем на прямой вызов `get_domains()` там, где нужен полный список, и на `find_domain(id)` helper для точечного поиска.

### Step 2: `app/api/chat.py` — перевести на registry

Полная новая версия файла (меняется только блок импортов + find_domain + отсутствие CoworkConfig):

```python
from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import AsyncGenerator

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from app.api.domains import get_domains
from app.services.chat import stream_domain_chat
from app.services.dialogues import append_message, read_history, resolve_dialogue_path
from app.services.manifest import Domain
from app.settings import settings

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/chat", tags=["chat"])


class ChatMessage(BaseModel):
    role: str
    text: str


class ChatRequest(BaseModel):
    messages: list[ChatMessage]


def find_domain(domain_id: str) -> Domain:
    for d in get_domains():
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
async def chat(domain_id: str, req: ChatRequest):
    domain = find_domain(domain_id)
    dlg_path = dialogue_path_for(domain)
    return StreamingResponse(
        sse_stream(domain, req.messages, dlg_path),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.get("/{domain_id}/history")
def chat_history(domain_id: str) -> list[dict]:
    domain = find_domain(domain_id)
    return read_history(dialogue_path_for(domain))
```

### Step 3: `app/api/shell.py`

```python
from __future__ import annotations

import logging

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.services.os_shell import UnsafePathError, assert_path_allowed, open_folder
from app.settings import settings

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/shell", tags=["shell"])


class OpenFolderRequest(BaseModel):
    path: str


@router.post("/open-folder")
def open_folder_endpoint(req: OpenFolderRequest) -> dict[str, bool]:
    try:
        resolved = assert_path_allowed(req.path, settings.WORKSPACE_ROOTS)
    except UnsafePathError as e:
        raise HTTPException(status_code=400, detail=str(e))
    try:
        open_folder(resolved)
    except Exception as e:
        logger.exception("open_folder failed")
        raise HTTPException(status_code=500, detail=f"Failed to open folder: {e}")
    return {"ok": True}
```

### Step 4: `app/services/os_shell.py` — сигнатура

```python
def assert_path_allowed(path: str, workspace_roots: list[str]) -> Path:
    p = Path(path).resolve()
    if not p.exists():
        raise UnsafePathError(f"Path does not exist: {p}")
    if not p.is_dir():
        raise UnsafePathError(f"Path is not a directory: {p}")
    roots = [Path(w).resolve() for w in workspace_roots]
    if not any(_is_relative_to(p, r) for r in roots):
        raise UnsafePathError(f"Path is outside of configured workspaces: {p}")
    return p
```

Всё остальное в файле без изменений.

### Step 5: `app/services/chat.py` и `app/services/dialogues.py`

Везде `from app.services.config_loader import Domain` → `from app.services.manifest import Domain`. Всё.

### Step 6: Тесты

`tests/test_domains_endpoint.py` — теперь использует fixture seed-данных через tmp_path + monkeypatch:

```python
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services.manifest import Domain, write_manifest
from app.settings import settings


@pytest.fixture(autouse=True)
def seeded_registry(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    appdata = tmp_path / "appdata"
    ws = tmp_path / "workspace"
    (ws / "projA").mkdir(parents=True)
    (ws / "group").mkdir(parents=True)
    (ws / "group" / "subA").mkdir(parents=True)

    write_manifest(
        appdata / "domains" / "global-assistant" / "manifest.json",
        Domain(id="global-assistant", kind="global", name="Global Assistant", order=10),
    )
    write_manifest(
        ws / "group" / ".cowork" / "manifest.json",
        Domain(id="group", kind="group", name="group", order=20,
               paths=[{"label": str(ws / "group"), "path": str(ws / "group"), "kind": "code"}]),
    )
    write_manifest(
        ws / "group" / "subA" / ".cowork" / "manifest.json",
        Domain(id="subA", kind="project", name="subA", parent_id="group", order=10,
               paths=[{"label": str(ws / "group" / "subA"), "path": str(ws / "group" / "subA"), "kind": "code"}]),
    )
    write_manifest(
        ws / "projA" / ".cowork" / "manifest.json",
        Domain(id="projA", kind="project", name="projA", order=30,
               paths=[{"label": str(ws / "projA"), "path": str(ws / "projA"), "kind": "code"}]),
    )

    monkeypatch.setattr(settings, "APP_DATA_DIR", str(appdata))
    monkeypatch.setattr(settings, "WORKSPACE_ROOTS", [str(ws)])
    yield


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)


def test_healthz(client: TestClient):
    r = client.get("/healthz")
    assert r.status_code == 200


def test_list_domains_returns_all_top_level(client: TestClient):
    r = client.get("/api/domains")
    assert r.status_code == 200
    data = r.json()
    ids = [d["id"] for d in data]
    # top-level only, ordered by order field
    assert ids == ["global-assistant", "group", "projA"]


def test_list_domains_populates_children(client: TestClient):
    r = client.get("/api/domains")
    data = r.json()
    group = next(d for d in data if d["id"] == "group")
    assert len(group["children"]) == 1
    assert group["children"][0]["id"] == "subA"
```

`tests/test_chat_endpoint.py` — тоже использует seed-фикстуру. Переписывается аналогично, плюс `global-assistant` в seeded_registry чтобы остальные тесты работали. Использовать готовую fixture, чтобы не дублировать setup — вынести в `conftest.py`.

Создать `tests/conftest.py`:

```python
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services.manifest import Domain, write_manifest
from app.settings import settings


@pytest.fixture
def seed_registry(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """Provides a seeded registry under tmp_path. Call `seed_registry()` to activate."""
    def _seed(domains: list[Domain] | None = None) -> tuple[Path, Path]:
        appdata = tmp_path / "appdata"
        ws = tmp_path / "workspace"
        ws.mkdir(exist_ok=True)

        if domains is None:
            domains = [
                Domain(id="global-assistant", kind="global", name="Global Assistant", order=10),
            ]
        for d in domains:
            if d.paths:
                # folder-attached
                primary = Path(d.paths[0].path)
                primary.mkdir(parents=True, exist_ok=True)
                write_manifest(primary / ".cowork" / "manifest.json", d)
            else:
                # config-only
                write_manifest(appdata / "domains" / d.id / "manifest.json", d)

        monkeypatch.setattr(settings, "APP_DATA_DIR", str(appdata))
        monkeypatch.setattr(settings, "WORKSPACE_ROOTS", [str(ws)])
        return appdata, ws

    return _seed


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)
```

`test_chat_endpoint.py` использует `seed_registry`:

```python
import pytest
from fastapi.testclient import TestClient

from app.services.manifest import Domain


@pytest.fixture(autouse=True)
def _seed(seed_registry):
    seed_registry([
        Domain(id="global-assistant", kind="global", name="Global Assistant",
               systemPrompt="Answer briefly.", order=10),
    ])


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

    h = client.get("/api/chat/global-assistant/history")
    data = h.json()
    assert len(data) == 2
    assert data[0]["role"] == "user"
    assert data[1]["role"] == "assistant"
    assert len(data[1]["text"]) > 0
```

`tests/test_shell.py` — тоже обновить через seed_registry (чтобы WORKSPACE_ROOTS имел tmp_path), плюс обновить под новую сигнатуру `assert_path_allowed`:

```python
import pytest
from fastapi.testclient import TestClient

from app.services.manifest import Domain


@pytest.fixture(autouse=True)
def _seed(seed_registry):
    appdata, ws = seed_registry([
        Domain(id="global-assistant", kind="global", name="Global Assistant", order=10),
    ])
    # shell tests use ws as workspace root
    return ws


def test_open_folder_rejects_outside_workspace(client: TestClient):
    r = client.post("/api/shell/open-folder", json={"path": "C:\\Windows"})
    assert r.status_code == 400


def test_open_folder_rejects_nonexistent(client: TestClient):
    r = client.post("/api/shell/open-folder", json={"path": "D:\\_workspace\\__nope_never_exists__"})
    assert r.status_code == 400
```

### Step 7: Прогон

```bash
cd "D:/_workspace/ai-assistants/02_src/apps/cowork-assistant/backend" && venv/Scripts/python.exe -m pytest -v
```

Expected: **все зелёные**. Точное число посчитать при прогоне и зафиксировать в отчёте.

### Step 8: Commit

```bash
cd "D:/_workspace/ai-assistants" && git add 02_src/apps/cowork-assistant/backend/app/api 02_src/apps/cowork-assistant/backend/app/services/chat.py 02_src/apps/cowork-assistant/backend/app/services/dialogues.py 02_src/apps/cowork-assistant/backend/app/services/os_shell.py 02_src/apps/cowork-assistant/backend/tests/conftest.py 02_src/apps/cowork-assistant/backend/tests/test_chat_endpoint.py 02_src/apps/cowork-assistant/backend/tests/test_domains_endpoint.py 02_src/apps/cowork-assistant/backend/tests/test_shell.py && git commit -m "feat(cowork-assistant/backend): wire registry into endpoints, tests via seed_registry fixture"
```

---

## Task 3.3: DELETE /api/domains/{id} endpoint

**Files:**
- Modify: `02_src/apps/cowork-assistant/backend/app/api/domains.py` — добавить DELETE handler + тесты

### Step 1: Добавить в `app/api/domains.py`:

```python
from pathlib import Path

from fastapi import HTTPException

from app.services.manifest import Domain


def _manifest_path(domain: Domain) -> Path:
    """Determine where this domain's manifest lives on disk."""
    from app.settings import settings
    if domain.paths:
        primary = Path(domain.paths[0].path)
        return primary / ".cowork" / "manifest.json"
    return Path(settings.APP_DATA_DIR) / "domains" / domain.id / "manifest.json"


def _is_safe_manifest_path(path: Path, app_data_dir: Path, workspace_roots: list[str]) -> bool:
    """Path must match one of the two sanctioned templates."""
    p = path.resolve()
    if p.name != "manifest.json":
        return False
    if p.parent.name == domain_id := (p.parent.parent.name if p.parent.name == ".cowork" else p.parent.name):
        pass  # avoid pyright warning; real check below
    # Template A: <workspace_root>/.../<anything>/.cowork/manifest.json
    for root in workspace_roots:
        root_resolved = Path(root).resolve()
        try:
            rel = p.relative_to(root_resolved)
            parts = rel.parts
            if ".cowork" in parts and parts[-1] == "manifest.json" and parts[-2] == ".cowork":
                return True
        except ValueError:
            continue
    # Template B: <app_data_dir>/domains/<id>/manifest.json
    try:
        rel = p.relative_to(app_data_dir.resolve())
        if len(rel.parts) == 3 and rel.parts[0] == "domains" and rel.parts[2] == "manifest.json":
            return True
    except ValueError:
        pass
    return False


@router.delete("/domains/{domain_id}")
def delete_domain(domain_id: str) -> dict[str, bool]:
    domains = get_domains()
    domain = next((d for d in domains if d.id == domain_id), None)
    # also allow deleting a sub-domain (which appears only as `children` in the tree,
    # but has its own manifest); for Inc 3 we only delete top-level domains by id
    if domain is None:
        raise HTTPException(status_code=404, detail=f"Domain '{domain_id}' not found")

    from app.settings import settings
    manifest = _manifest_path(domain)
    if not _is_safe_manifest_path(manifest, Path(settings.APP_DATA_DIR), settings.WORKSPACE_ROOTS):
        raise HTTPException(status_code=400, detail=f"Refusing to delete unsafe path: {manifest}")
    if not manifest.exists():
        raise HTTPException(status_code=404, detail=f"Manifest file missing: {manifest}")

    manifest.unlink()
    return {"ok": True}
```

**Important:** это единственный endpoint в Inc 3, который УДАЛЯЕТ что-то. Путь валидируется в `_is_safe_manifest_path`: либо `<workspace>/.../path/.cowork/manifest.json`, либо `<APPDATA>/domains/<id>/manifest.json`. Любой другой — 400.

### Step 2: Тесты `tests/test_domains_endpoint.py` — добавить

```python
def test_delete_config_only_domain(client: TestClient, seed_registry):
    seed_registry([
        Domain(id="doomed", kind="global", name="doomed", order=10),
    ])
    # sanity: domain exists
    r = client.get("/api/domains")
    assert any(d["id"] == "doomed" for d in r.json())
    # delete
    r = client.delete("/api/domains/doomed")
    assert r.status_code == 200
    # now gone
    r = client.get("/api/domains")
    assert not any(d["id"] == "doomed" for d in r.json())


def test_delete_nonexistent_404(client: TestClient):
    r = client.delete("/api/domains/nope")
    assert r.status_code == 404


def test_delete_folder_attached_domain_keeps_folder(client: TestClient, tmp_path: Path, monkeypatch, seed_registry):
    """Deleting a domain removes ONLY the manifest, not the primary folder or other files."""
    ws = tmp_path / "workspace"
    ws.mkdir(exist_ok=True)
    proj = ws / "proj"
    proj.mkdir()
    # user's "real" file inside the project folder
    (proj / "README.md").write_text("important user content", encoding="utf-8")

    seed_registry([
        Domain(id="proj", kind="project", name="proj", order=10,
               paths=[{"label": str(proj), "path": str(proj), "kind": "code"}]),
    ])

    r = client.delete("/api/domains/proj")
    assert r.status_code == 200
    # manifest gone
    assert not (proj / ".cowork" / "manifest.json").exists()
    # USER'S FILE STILL THERE
    assert (proj / "README.md").read_text(encoding="utf-8") == "important user content"
    # .cowork directory might be empty now, that's ok; we don't delete the dir itself
```

Обрати внимание на третий тест: он специально проверяет, что **README.md пользователя внутри папки не трогается**. Это обязательная safety-проверка, которую нельзя оптимизировать / упростить.

### Step 3: Commit

```bash
cd "D:/_workspace/ai-assistants" && git add 02_src/apps/cowork-assistant/backend/app/api/domains.py 02_src/apps/cowork-assistant/backend/tests/test_domains_endpoint.py && git commit -m "feat(cowork-assistant/backend): DELETE /api/domains/{id} (manifest only, safe-path check)"
```

---

## Task 3.4 (manual, controller-run): Migrate cowork.config.json → manifests

**Этот таск я выполняю сам**, не через субагента, потому что он пишет файлы в реальные проектные папки пользователя. Перед запуском показываю пользователю полный список путей и жду подтверждения.

### Шаги

1. **Прочитать** текущий `backend/cowork.config.json`.
2. **Определить для каждого домена**, куда идёт его манифест:
   - `global-assistant`, `infopole`, `communications` → `%APPDATA%\cowork-assistant\domains\<id>\manifest.json` (config-only).
   - `ai-assistants` → `D:\_workspace\ai-assistants\.cowork\manifest.json` (folder-attached, корневой).
   - `economic-magazine`, `graph-parsing-714`, `deep-research-listing`, `graph-parsing-706`, `team-assistant` → `<path>\.cowork\manifest.json`. Перед записью проверить, что `<path>` реально существует. Если нет — записать манифест в APPDATA с пустым `paths` + комментарий в поле `continuity` про «папка не найдена при миграции».
   - Дочерние домены ai-assistants (`cowork-assistant`, `search-assistant`, `listing-assistant`, `assistant-core`) → `<child_path>\.cowork\manifest.json` с `parent_id: "ai-assistants"`. Проверять существование папок.
3. **Проставить `order`**: 10, 20, 30, 40, ... в порядке, как в текущем cowork.config.json.
4. **Проставить `created_at`** (текущий UTC-iso, одинаковый для всех).
5. **Проставить `created_via_skill: "migration-from-fixture"`**.
6. **Показать пользователю список путей** и дождаться `ОК`.
7. **Записать манифесты.**
8. **Удалить `backend/cowork.config.json`** (тоже после подтверждения).
9. **Commit**: `feat(cowork-assistant/backend): migrate fixture to manifests, remove cowork.config.json`.

### Step verification

- После миграции: `curl http://localhost:8742/api/domains` возвращает ТЕ ЖЕ 9 доменов, что и раньше (по структуре).
- Home в браузере после перезапуска сервера выглядит идентично предыдущей версии.

---

## Task 3.5: E2E verification

Контроллер (я) через chrome-devtools MCP:

1. Прибить работающие uvicorn/vite (если запущены с предыдущих задач).
2. Запустить backend (8742) + frontend (8743).
3. Открыть `http://localhost:8743/`.
4. Сверить скриншот overview — должен **совпадать** с `inc1-overview.png`.
5. Клик focus-ai-assistants → проверить что 4 суб-проекта отображаются (значит `parent_id` корректно собрал иерархию).
6. Открыть диалог с ai-assistants → отправить «тест инкремента 3» → дождаться ответа.
7. Сверить, что `.cowork/dialogues/ai-assistants.md` всё ещё получает обновления (история не поломана).
8. Проверить console на ошибки.
9. Прибить сервера.

**Коммит не требуется** — это верификация.

---

## Self-Review

**Spec coverage:**
- §1 цель (манифесты вместо config) → Tasks 3.1 (сервис), 3.2 (endpoints), 3.4 (миграция).
- §2 safety (только `.cowork/` и APPDATA) → Task 3.3 (DELETE с whitelist).
- §3 контракт `/api/domains` без изменений для фронта → Task 3.2 тесты подтверждают.
- §4 parent_id-иерархия → Task 3.1 `assemble_tree`, Task 3.2 тест children.
- §5 чистая удаляемость манифестов → Task 3.3 + test «keeps folder».

**Placeholder check:** в плане всё конкретно.

**Type consistency:** `Domain` из `manifest.py` — единая модель, используется везде. Frontend не меняется (тот же JSON-контракт).

---

*Конец плана Инкремента 3.*
