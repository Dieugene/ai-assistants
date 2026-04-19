# Prototype fixture · cowork-assistant dashboard

Сгенерировано: 2026-04-18. Основано на реальном состоянии `D:\_workspace\` (7 git-проектов, из которых 6 собственных + 1 внешний клон `page-index` от VectifyAI — исключён).

Коммитов за последние 7 дней по всем репозиториям — 0 (активность снизилась ~12 дней назад). Timeline показывает окно последних ~3 недель (иначе было бы пусто).

---

## Секция 1 · Projects

Отсортировано по свежести последней активности.

**economic-magazine**
- path: `economic-magazine/`
- attached: `02_src/vte-frontend/`, `02_src/design/`, `02_src/design-alt-navy/`
- branch: `main`
- status: `uncommitted: +2 untracked (backlog.txt, tmp/)`
- last commit: "Update API spec: remove lang param, Reference.id; add changelog" — Eugene Ditkovsky — 12 days ago
- activity (7d): 0 commits
- claude-code session: `vte-api-spec`
- description: Фронтенд научного журнала «Вопросы теоретической экономики» — публичный сайт + админ-панель.

**ai-assistants**
- path: `ai-assistants/`
- attached: `02_src/packages/` (assistant-core, tool-registry, sandbox-runner), `02_src/apps/` (search-assistant, listing-assistant), `01_projects/` (3 подпроекта)
- branch: `main`
- status: `uncommitted: +2 untracked (00_docs/architecture/cowork-concept-v1.md, 01_projects/cowork-assistant/)`
- last commit: "Search assistant: implementation plan, backlog, backend, frontend, deploy config" — Eugene Ditkovsky — 15 days ago
- activity (7d): 0 commits
- claude-code session: `cowork-design`
- description: Платформа ИИ-ассистентов — монорепо общих пакетов + тонкие приложения поверх них.

**graph-parsing-714**
- path: `graph-parsing-714/`
- attached: `02_src/pipeline/`, `02_src/configurator/`
- branch: `main`
- status: `uncommitted: +3 untracked (.env, egg-info/, pandoc installer)`
- last commit: "Implementation plan, backlog, specs, pipeline and configurator" — Eugene Ditkovsky — 16 days ago
- activity (7d): 0 commits
- claude-code session: `714-pipeline`
- description: Конфигуратор и надзорный календарь раскрытия информации по Положению ЦБ 714-П.

**deep-research-listing**
- path: `deep-research-listing/`
- attached: `02_src/interface/` (frontend + backend), `02_src/level_1/`, `02_src/level_3/`, `02_src/pipeline/`, `02_src/institutional/`
- branch: `main`
- status: `uncommitted: +4 untracked (backend.zip, deploy.tar.gz, 2× listing_research.db)`
- last commit: "Tasks 006-014: interface redesign, pipeline enhancements, institutional metrics" — Eugene Ditkovsky — 21 days ago
- activity (7d): 0 commits
- claude-code session: `listing-interface`
- description: Многоуровневый Deep Research пайплайн по требованиям листинга ЦБ (47 юрисдикций × 65 бирж).

**graph-parsing-706**
- path: `graph-parsing-706/`
- branch: `fresh-start`
- status: `uncommitted: +1 modified (.claude/settings.local.json), +8 untracked (SPEC.md, formalization/law_crossref/diagnostics specs)` · ahead N/A (no upstream)
- last commit: "Initial project structure (fresh start)" — Eugene Ditkovsky — 32 days ago
- activity (7d): 0 commits
- claude-code session: `706-specs`
- description: Родственный проект к 714-П — разбор Положения 706-П, сейчас на стадии проработки спецификаций.

**team-assistant**
- path: `team-assistant/`
- attached: `02_src/core/`, `02_src/sim/`, `02_src/vs_ui/`
- branch: `main`
- status: `uncommitted: +10 modified (core/api, dialogue/agent, event_bus, llm_provider, output_router и др.), backlog.md`
- last commit: "Add skeleton delivery artifacts and start iteration 2." — Eugene Ditkovsky — 56 days ago
- activity (7d): 0 commits
- claude-code session: `team-iter2`
- description: Мультиагентный сервис коллективной работы — каждый участник общается со своим AI, ассистенты обмениваются через event bus.

---

## Секция 2 · Git activity timeline

Последние 15 коммитов по всем проектам (окно — ~3 недели, т.к. за 2 дня пусто). Сортировка — свежие сверху.

```
2026-04-06 18:26 · economic-magazine · 2edd6d9 — Update API spec: remove lang param, Reference.id; add changelog
2026-04-03 16:37 · ai-assistants · 5d0c418 — Search assistant: implementation plan, backlog, backend, frontend, deploy config
2026-04-03 12:57 · economic-magazine · 0f0aabb — Add Dockerfile, deployment docs, standalone build  ↔ см. ai-assistants
2026-04-03 12:19 · economic-magazine · df13a4c — Add .env.example, update README with setup instructions
2026-04-02 21:49 · graph-parsing-714 · dc33700 — Implementation plan, backlog, specs, pipeline and configurator  ↔ см. ai-assistants
2026-04-02 13:20 · graph-parsing-714 · 0dfc927 — Initial project structure from template (specified-v1.6)
2026-04-02 11:36 · ai-assistants · 26f4917 — Initial workspace structure for AI assistants platform
2026-03-31 15:56 · economic-magazine · 5b568d2 — Remove personal names from README files
2026-03-31 15:40 · economic-magazine · 28b7e94 — Update README with full project docs, remove dev tooling from repo
2026-03-31 15:13 · economic-magazine · 470843a — A11y/SEO fixes, API spec with examples, README for backend
2026-03-30 18:25 · economic-magazine · 865c3c4 — Add architecture docs, specs, and initial frontend implementation
2026-03-28 15:21 · deep-research-listing · 5175a36 — Tasks 006-014: interface redesign, pipeline enhancements, institutional metrics
2026-03-28 11:14 · economic-magazine · 2e7e3da — Initial project structure from template (specified-v1.6)
2026-03-20 17:36 · deep-research-listing · 25ff3a6 — Handoff + fix step order (translate before matrix) + backlog update
2026-03-20 16:48 · deep-research-listing · 3b77e8e — Task 027: cells_list update from tier_map + full pipeline re-run
```

---

## Секция 3 · External Context Index

```
session · cowork-design    · f3a2e18c-b4d1-4e77-9a2c-5e0b8d3f1a62 · attached to: ai-assistants
session · vte-api-spec     · 2b891d4f-7c3a-4d8e-9f1b-6a8c2e5d9b34 · attached to: economic-magazine
session · 714-pipeline     · 7e5c9a32-1f4b-4d6a-8e3c-9b7a2d8f1e6c · attached to: graph-parsing-714
session · listing-interface · 4d1e8b7a-3c5f-4a9d-b2e6-8f4c1a7d3e9b · attached to: deep-research-listing
repo · https://github.com/Dieugene/ai-assistants.git           · ai-assistants
repo · https://github.com/Dieugene/economic-magazine.git       · economic-magazine
repo · https://github.com/Dieugene/deep-research-listing.git   · deep-research-listing
chat · Claude Desktop — "схема монорепо для ИИ-ассистентов"    · ai-assistants
chat · Claude Desktop — "публикация Docker-образов в ghcr.io"  · ai-assistants
folder · D:\_workspace\ai-assistants\00_docs\architecture\cowork-concept-v1.md · ai-assistants
note · Miro "Профиль эмитента — карта переключателей D01–D14"  · graph-parsing-714
```

---

## Секция 4 · Today

- 🎯 **Дособрать fixture для прототипа cowork-assistant** · ai-assistants · сейчас · *in focus*
- 📝 Закоммитить `cowork-concept-v1.md` и новую папку `01_projects/cowork-assistant/` · ai-assistants · сейчас
- 🗂 Разобраться с `backlog.txt` и `tmp/` в economic-magazine — положить в места или убрать · economic-magazine · сегодня
- 🧹 Почистить WIP в team-assistant (10 файлов висят 8 недель) — либо довести итерацию 2, либо откатить · team-assistant · ждёт
- 📦 `.env`, egg-info, pandoc installer в 714-п — добавить в .gitignore · graph-parsing-714 · 10:00
- 📚 Свести черновики спек 706-П в единый SPEC.md и закоммитить · graph-parsing-706 · вчера

---

## Секция 5 · Chat snippets

```
assistant: В ai-assistants с пятницы висят два untracked — cowork-concept-v1.md
  в архитектуре и новая папка 01_projects/cowork-assistant/. Это то, над чем
  сейчас работаем?
user: да, это оно. пока не коммитить, доделываю fixture
assistant: Ок. Ещё напомню: в economic-magazine 12 дней назад был коммит с API
  spec, дальше ничего. И там с тех пор болтается backlog.txt и tmp/ —
  возможно стоит прибрать, пока не потерялось зачем они.
user: tmp потом удалю. backlog — посмотри, что там
assistant: Открою в сессии vte-api-spec. Если это черновик для переноса в
  00_docs/backlog.md — перенесу и удалю, если нет — вынесу в отдельный файл.
user: ок
assistant: Ещё одна вещь: team-assistant стоит 8 недель, 10 изменённых файлов
  в core/. Это итерация 2, которую начали и не закрыли. Решим сейчас или
  оставим на потом?
```

---

## Секция 6 · Scheduled

```
weekly repo digest              · Пн 10:00
behind-check across all repos   · ежедневно 9:00
cowork-assistant MVP review     · через неделю (после сбора fixture и прототипа)
```

---

## Секция 7 · Quick Actions

```
Открыть economic-magazine в IDE
Новая Claude Code сессия в ai-assistants
Активировать venv для graph-parsing-714 (Python pipeline)
Поднять docker-compose для economic-magazine (backend + frontend)
Открыть logs search-assistant deploy (02_src/apps/search-assistant)
```
