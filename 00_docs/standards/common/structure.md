# Структура рабочего пространства

## Обзор

```
ai-assistants/
├── .agents/                  # Описания ролей агентов (общие)
│   ├── architect.md
│   ├── tech-lead.md
│   ├── developer.md
│   ├── reviewer.md
│   └── history/              # Сохраненные истории диалогов
├── .claude/                  # Настройки Claude Code
│   ├── skills/              # Skills для динамической загрузки
│   └── commands/            # Слеш-команды
├── 00_docs/                 # Платформенная документация
│   ├── architecture/        # Общая архитектура + ADR
│   └── standards/           # Стандарты по ролям
├── 01_projects/             # Проекты (по одному на ассистента)
│   └── {project-name}/
│       ├── 00_architecture/ # Частная архитектура проекта
│       ├── 01_specs/        # Референсы, требования
│       ├── 02_tasks/        # Задачи (NNN_название/)
│       ├── 03_data/         # Данные для тестирования
│       ├── 04_logs/         # Логи
│       └── backlog.md       # Реестр задач проекта
├── 02_src/                  # Монорепо (Turborepo)
│   ├── packages/            # Общие пакеты
│   │   ├── assistant-core/
│   │   ├── tool-registry/
│   │   └── sandbox-runner/
│   ├── apps/                # Приложения-ассистенты
│   │   ├── search-assistant/
│   │   └── listing-assistant/
│   ├── turbo.json
│   └── package.json
├── AGENTS.md                # Специфика для агентов
├── DEVELOPER_WORKFLOW.md    # Рабочий процесс
└── README.md                # Описание для людей
```

## Мультипроектная организация

Код — общий в `02_src/`. Управление проектами — раздельное в `01_projects/`.

Агент всегда работает **в контексте конкретного проекта**. Задачи, backlog, данные — в `01_projects/{project-name}/`.

## Нумерация папок задач

**Трехзначные числа:**
```
01_projects/search-assistant/02_tasks/
├── 001_first_feature/
├── 002_bug_fix/
├── 003_refactoring/
...
├── 010_another_feature/
```

## Структура папки задачи

```
02_tasks/003_feature_name/
├── task_brief_01.md          # Постановка от Tech Lead
├── implementation_01.md      # Отчет Developer
├── review_01.md              # Результаты проверки Reviewer
└── _questions_tech_lead.md   # Вопросы для эскалации (опционально)
```

**Правило:** Все основные файлы задачи нумеруются с `_01`, затем `_02` и т.д. при итерациях.

**Служебные файлы** (начинаются с `_`):
- Временные/передаточные
- Могут быть удалены после завершения
- Примеры: `_questions_tech_lead.md`, `_developer_handoff.md`, `_draft_notes.md`

## Архитектурные решения

Два уровня:

**Платформенные** (в `00_docs/architecture/`):
```
00_docs/architecture/
├── overview.md                # Общая архитектура платформы
├── decision_001_monorepo.md   # ADR нумеруются трехзначно
└── _draft_topic.md           # Черновики (с _)
```

**Проектные** (в `01_projects/{project}/00_architecture/`):
```
01_projects/search-assistant/00_architecture/
├── decision_001_parallel_api.md
└── implementation_plan.md
```

**Правило:** ADR нумеруются трехзначно, черновики для обсуждения с префиксом `_`.

## Backlog

Каждый проект имеет свой `backlog.md`:

```markdown
| ID | Название | Приоритет | Статус | Дата начала | Дата завершения |
|---|---|---|---|---|---|
| 001 | Feature X | High | Выполнена | 2025-01-05 | 2025-01-10 |
| 002 | Bug fix Y | Medium | В работе | 2025-01-11 | - |
```

## Правила работы с версиями файлов

### Не перезаписывать

✅ **Правильно:**
```
02_tasks/003_feature/
├── analysis_01.md    # С самого начала
└── analysis_02.md    # При итерации
```

**Причина:** История изменений, единообразие, возможность вернуться к предыдущей версии.

## Ссылки на файлы

**Используй относительные пути от корня рабочего пространства:**
```markdown
См. `00_docs/architecture/overview.md`
Задача: `01_projects/search-assistant/02_tasks/001_setup/task_brief_01.md`
Код: `02_src/packages/assistant-core/src/index.ts`
```

## Ревизии документов

**Append-only секции:**
```markdown
## Revision 1

**Дата:** 2025-01-13
**Проверено:** [Область]
**Выводы:** [Вывод]
**Рекомендации:** [Действия]
```

Каждая новая ревизия - новая секция с инкрементным номером.

## Git Worktrees

**Назначение:** Параллельная работа над независимыми задачами в одном репозитории.

**Правило:** Имя директории worktree = имя ветки (например `.worktrees/experiment/` на ветке `experiment`).

**Управление:** Architect через `.claude/skills/worktree/SKILL.md`

## Размещение тестов

Тесты располагаются внутри `02_src/` в соответствии со структурой монорепо:

```
02_src/packages/assistant-core/
├── src/
├── tests/             # Тесты пакета
└── package.json
```

## Работа с .gitignore

**.gitignore — для временных/сгенерированных файлов, не для плохой структуры.**

**Добавляй:**
- `node_modules/`, `dist/`, `build/`, `.turbo/`, `.next/`
- `.env`, `.env.local` (секреты)
- `__pycache__/`, `*.pyc`

**Принцип:** Если файл мешает — сначала подумай куда переместить, потом думай про .gitignore.
