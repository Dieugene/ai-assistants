# Cowork Assistant — Implementation Plan (Increment 4)

> REQUIRED SUB-SKILL: superpowers:subagent-driven-development.

**Goal:** Сделать любую панель-домен фокусируемой (а не только economic-magazine и ai-assistants). Раскладка генерируется по правилам kind+state, без жёстких таблиц с прибитыми id. Решает оба замечания пользователя: (1) graph-parsing/team-assistant и т.д. теперь кликаются; (2) клик по Global Assistant раскрывает его в большую панель, где видно весь диалог.

**Architecture:**
- Удалить из `App.tsx` константы `BASE_STATE`, `FOCUS_ECONOMIC`, `FOCUS_AI`, `LAYOUTS`, `ORDER`, `STATE_LABELS`, тип `StateName`.
- Состояние редуцируется до одного `focusedId: string | null`.
- Новый чистый модуль `utils/layout.ts` с двумя функциями: `overviewLayout(domains)` (натуральные размеры по kind, текущая прототипная раскладка для 9 доменов) и `focusLayout(domains, focusedId)` (focused → 8×7, остальные → 8 слотов в правом сайдбаре + нижнем ряду по приоритету kind).
- Tile становится кликабельным для любого домена с `kind != 'sketch'` (sketches без чата, фокусить нечего).
- StateSwitcher удалить (был отладочным enum'ом).
- `domain-label` "Разработки" — удалить (захардкожен в overview, противоречит модели; группировка по `parent_id`-семантике придёт в Inc 5+).

**Tech:** React-only изменения, без новых зависимостей. Бэкенд не трогаем.

**Previous HEAD:** `4aa82e3` (Inc 3 done).

---

## Алгоритм генерации раскладки

### Overview (focusedId === null)

Натуральные размеры по `kind`, фиксируем поведение прототипа:

| kind | cols × rows |
|---|---|
| global | 4 × 3 |
| group  | 4 × 3 |
| project | определяется позицией: первые два `project` после group/global получают 4×3, дальше — 3×3 |
| sketch | 6 × 2 |

Логика «первые два project — широкие» нужна, чтобы строка 1 была заполнена `(4+4+4=12)` без щелей. Это компромисс между генерализацией и пиксельной фиделностью прототипа: используем не позицию-в-конфиге а позицию-в-категории.

Алгоритм:
```ts
function overviewLayout(domains: Domain[]): Layout {
  const out: Layout = {};
  let projectsSeen = 0;
  for (const d of domains) {
    if (d.kind === 'global' || d.kind === 'group') {
      out[d.id] = { cols: 4, rows: 3 };
    } else if (d.kind === 'project') {
      out[d.id] = projectsSeen < 1 ? { cols: 4, rows: 3 } : { cols: 3, rows: 3 };
      projectsSeen += 1;
    } else if (d.kind === 'sketch') {
      out[d.id] = { cols: 6, rows: 2 };
    }
  }
  return out;
}
```

Порядок отрисовки в overview: тот, в котором приходят `domains` из `/api/domains` (registry уже сортирует по `order`). Никакого `label-dev` отдельной плиткой нет.

### Focus (focusedId !== null)

Фиксированный набор «слотов» вокруг большого фокусного места:

```
+---------------+--+--+
|               |TR|TR|     focused: cols 1-8, rows 1-7
|   focused     |TR|TR|     TR (top-right): cols 9-12, rows 1-3, span 4×3
|   8 × 7       |TR|TR|
|               +--+--+
|               |MR|MR|     MR (mid-right): cols 9-12, rows 4-5, span 4×2
|               |MR|MR|
|               +--+--+
|               |N1|N2|     N1, N2 (narrow): 2×2 each, cols 9-10 + 11-12, rows 6-7
|               |N1|N2|
+--+--+--+--+--+--+--+
|B1|B1|B1|B2|B2|B2|...     B1..B4 (bottom): 3×2 each, rows 8-9, cols 1-3, 4-6, 7-9, 10-12
```

Слоты по приоритету: TR → MR → N1 → N2 → B1 → B2 → B3 → B4 (всего 8 слотов для not-focused доменов).

Распределение между слотами и доменами по приоритету kind:
1. Global Assistant (если он не focused) → TR
2. Group-домены (если не focused) → MR (или дальше, если global отдал MR)
3. Projects → N1, N2, оставшиеся → B-слоты
4. Sketches → последние B-слоты

Алгоритм:
```ts
const SLOTS_FOCUS: Span[] = [
  { cols: 4, rows: 3 },  // TR
  { cols: 4, rows: 2 },  // MR
  { cols: 2, rows: 2 },  // N1
  { cols: 2, rows: 2 },  // N2
  { cols: 3, rows: 2 },  // B1
  { cols: 3, rows: 2 },  // B2
  { cols: 3, rows: 2 },  // B3
  { cols: 3, rows: 2 },  // B4
];

const KIND_PRIORITY: Record<DomainKind, number> = {
  global: 0,
  group: 1,
  project: 2,
  sketch: 3,
};

function focusLayout(domains: Domain[], focusedId: string): Layout {
  const focused = domains.find(d => d.id === focusedId);
  if (!focused) return {};
  const others = domains.filter(d => d.id !== focusedId);
  others.sort((a, b) => KIND_PRIORITY[a.kind] - KIND_PRIORITY[b.kind] || a.order - b.order);
  const out: Layout = { [focusedId]: { cols: 8, rows: 7 } };
  for (let i = 0; i < others.length && i < SLOTS_FOCUS.length; i++) {
    out[others[i].id] = SLOTS_FOCUS[i];
  }
  return out;
}
```

Если доменов больше 9 — лишние не получают раскладки и не рендерятся. На Inc 4 принимаем эту границу; в Inc 5+ если динамические домены добавятся, раздвинем слоты.

### Порядок отрисовки (для CSS `grid-auto-flow: row dense`)

В focus state — focused первым (получает top-left), дальше others отсортированные.
В overview — `domains` в порядке от registry.

```ts
function renderOrder(domains: Domain[], focusedId: string | null): Domain[] {
  if (focusedId === null) return domains;
  const focused = domains.find(d => d.id === focusedId);
  if (!focused) return domains;
  const others = domains.filter(d => d.id !== focusedId);
  others.sort((a, b) => KIND_PRIORITY[a.kind] - KIND_PRIORITY[b.kind] || a.order - b.order);
  return [focused, ...others];
}
```

### Кликабельность

```ts
const isFocusable = (d: Domain) => d.kind !== 'sketch';
```

Sketches (`infopole`, `communications`) у нас без чата, фокусировать их бессмысленно для UX — просто оставляем некликабельными (они и так показывают весь свой контент).

Если у пользователя есть уже focused домен — клик по нему сбрасывает focus в null (toggle). Клик по другому focusable — переключает focus на него (без промежуточного overview).

---

## Task 4.1: Generic layout module + App.tsx refactor

**Files:**
- Create: `02_src/apps/cowork-assistant/frontend/src/utils/layout.ts`
- Modify (full rewrite): `02_src/apps/cowork-assistant/frontend/src/App.tsx`

### Step 1: `src/utils/layout.ts`

```ts
import type { Domain, DomainKind } from '@/types/domain';

export type Span = { cols: number; rows: number };
export type Layout = Record<string, Span>;

const KIND_PRIORITY: Record<DomainKind, number> = {
  global: 0,
  group: 1,
  project: 2,
  sketch: 3,
};

const SLOTS_FOCUS: Span[] = [
  { cols: 4, rows: 3 }, // TR
  { cols: 4, rows: 2 }, // MR
  { cols: 2, rows: 2 }, // N1
  { cols: 2, rows: 2 }, // N2
  { cols: 3, rows: 2 }, // B1
  { cols: 3, rows: 2 }, // B2
  { cols: 3, rows: 2 }, // B3
  { cols: 3, rows: 2 }, // B4
];

export function isFocusable(d: Domain): boolean {
  return d.kind !== 'sketch';
}

export function overviewLayout(domains: Domain[]): Layout {
  const out: Layout = {};
  let projectsWide = 0;
  for (const d of domains) {
    if (d.kind === 'global' || d.kind === 'group') {
      out[d.id] = { cols: 4, rows: 3 };
    } else if (d.kind === 'project') {
      out[d.id] = projectsWide < 1 ? { cols: 4, rows: 3 } : { cols: 3, rows: 3 };
      projectsWide += 1;
    } else if (d.kind === 'sketch') {
      out[d.id] = { cols: 6, rows: 2 };
    }
  }
  return out;
}

export function focusLayout(domains: Domain[], focusedId: string): Layout {
  const focused = domains.find((d) => d.id === focusedId);
  if (!focused) return {};
  const out: Layout = { [focusedId]: { cols: 8, rows: 7 } };
  const others = [...domains.filter((d) => d.id !== focusedId)].sort(
    (a, b) => KIND_PRIORITY[a.kind] - KIND_PRIORITY[b.kind] || a.order - b.order,
  );
  for (let i = 0; i < others.length && i < SLOTS_FOCUS.length; i++) {
    out[others[i].id] = SLOTS_FOCUS[i];
  }
  return out;
}

export function renderOrder(domains: Domain[], focusedId: string | null): Domain[] {
  if (focusedId === null) return domains;
  const focused = domains.find((d) => d.id === focusedId);
  if (!focused) return domains;
  const others = [...domains.filter((d) => d.id !== focusedId)].sort(
    (a, b) => KIND_PRIORITY[a.kind] - KIND_PRIORITY[b.kind] || a.order - b.order,
  );
  return [focused, ...others];
}
```

### Step 2: Rewrite `src/App.tsx`

```tsx
import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchDomains } from '@/api/client';
import { useFLIP } from '@/hooks/useFLIP';
import { useDomainChat } from '@/hooks/useDomainChat';
import { PanelFor } from '@/components/panels/PanelFor';
import { Icon } from '@/components/primitives/Icon';
import {
  type Layout,
  type Span,
  focusLayout,
  isFocusable,
  overviewLayout,
  renderOrder,
} from '@/utils/layout';
import type { Domain } from '@/types/domain';

export default function App() {
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [domains, setDomains] = useState<Domain[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchDomains()
      .then((list) => setDomains(list))
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFocusedId(null);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const register = useFLIP(focusedId);

  const onTileClick = useCallback(
    (d: Domain) => {
      if (!isFocusable(d)) return;
      setFocusedId((prev) => (prev === d.id ? null : d.id));
    },
    [],
  );

  const layout: Layout = useMemo(() => {
    if (!domains) return {};
    return focusedId === null ? overviewLayout(domains) : focusLayout(domains, focusedId);
  }, [domains, focusedId]);

  const order: Domain[] = useMemo(() => {
    if (!domains) return [];
    return renderOrder(domains, focusedId);
  }, [domains, focusedId]);

  const focusedDomain = focusedId ? domains?.find((d) => d.id === focusedId) ?? null : null;

  const now = new Date();
  const timeStr = now.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

  if (error) return <div style={{ padding: 40, fontFamily: 'sans-serif', color: '#B34D3C' }}>Не удалось загрузить домены: {error}</div>;
  if (!domains) return <div style={{ padding: 40, fontFamily: 'sans-serif' }}>Загружаем домены…</div>;

  const stateName = focusedId === null ? 'overview' : `focus-${focusedId}`;

  return (
    <div className="app" data-screen-label={`home-${stateName}`}>
      <header className="top-bar">
        <div className="top-left">
          <span className="brand-mark" />
          <span className="brand-wordmark">cowork</span>
        </div>
        <div className="top-center">
          <span className="state-title">
            {focusedDomain ? <>focus · <em>{focusedDomain.name}</em></> : 'ровный обзор'}
          </span>
          <span className="state-note">
            {focusedDomain ? 'клик по фону или Esc — вернуться' : 'клик по любой панели — focus'}
          </span>
        </div>
        <div className="top-right">
          <span>Евгений</span>
          <span className="top-sep">·</span>
          <span className="top-time">{timeStr}</span>
        </div>
      </header>

      <main className="canvas">
        <div className={`bento bento--${focusedId === null ? 'overview' : 'focus'}`}>
          {order.map((d) => {
            const span = layout[d.id];
            if (!span) return null;
            return (
              <Tile
                key={d.id}
                domain={d}
                span={span}
                focused={focusedId === d.id}
                dim={!!focusedId && focusedId !== d.id && d.kind !== 'global'}
                clickable={isFocusable(d)}
                register={register}
                onClick={() => onTileClick(d)}
              />
            );
          })}
        </div>
      </main>

      <footer className="bottom-hint">
        <span className="hint-key">Esc</span>
        <span>сбросить фокус</span>
        <span className="hint-sep">·</span>
        <span>клик по любой панели — focus</span>
      </footer>
    </div>
  );
}

interface TileProps {
  domain: Domain;
  span: Span;
  focused: boolean;
  dim: boolean;
  clickable: boolean;
  register: (id: string, el: HTMLElement | null) => void;
  onClick: () => void;
}

function Tile({ domain, span, focused, dim, clickable, register, onClick }: TileProps) {
  const { messages, streaming, send } = useDomainChat(domain.id);

  return (
    <div
      ref={(el) => register(domain.id, el)}
      className={
        'tile' +
        ` tile--${domain.kind}` +
        (focused ? ' tile--focused' : '') +
        (dim ? ' tile--dim' : '') +
        (clickable ? ' tile--clickable' : '')
      }
      style={{ gridColumn: `span ${span.cols}`, gridRow: `span ${span.rows}` }}
      onClick={clickable ? onClick : undefined}
      data-domain={domain.id}
      data-screen-label={`domain-${domain.id}`}
    >
      <div className="tile-inner">
        <PanelFor domain={domain} focused={focused} messages={messages} streaming={streaming} onSend={send} />
      </div>
      {focused && (
        <button
          className="tile-close"
          onClick={(e) => {
            e.stopPropagation();
            onClick();
          }}
          aria-label="Сбросить фокус"
        >
          <Icon name="x" size={13} color="var(--text-secondary)" />
        </button>
      )}
    </div>
  );
}
```

**Что удалено сравнительно с прежним App.tsx:**
- Константы `BASE_STATE`, `FOCUS_ECONOMIC`, `FOCUS_AI`, `LAYOUTS`, `ORDER`, `STATE_LABELS`
- Тип `StateName` и связанная state-машина
- Компонент `StateSwitcher` (вместе с фактическим рендером)
- Хардкод `clickable = id === '...' || id === '...'`
- Условный `if (id === 'label-dev') ...` в map'е и сам label-dev
- Импорт `Span` теперь из `@/utils/layout`

### Step 3: TypeScript check + build

```bash
cd "D:/_workspace/ai-assistants/02_src/apps/cowork-assistant/frontend" && npm run typecheck
```
Expected: 0 ошибок.

```bash
cd "D:/_workspace/ai-assistants/02_src/apps/cowork-assistant/frontend" && npm run build 2>&1 | tail -10
```
Expected: clean build.

### Step 4: Commit

```bash
cd "D:/_workspace/ai-assistants" && git add 02_src/apps/cowork-assistant/frontend/src/utils 02_src/apps/cowork-assistant/frontend/src/App.tsx && git commit -m "feat(cowork-assistant/frontend): universal focus/layout — any domain clickable, layouts generated from kind+state"
```

---

## Task 4.2: E2E verification (controller, MCP)

Контроллер сам через chrome-devtools MCP:

1. Перезапустить cowork-серверы (8742/8743) — фронт должен подхватить новый App.tsx.
2. Открыть `http://localhost:8743/` (либо reload текущей вкладки).
3. Сверить overview: визуально такой же, как inc3-from-manifests.png (должны совпасть пиксельно — натуральные spans те же).
4. Кликнуть `graph-parsing-714` → проверить, что он раскрылся (8×7), остальные ужались. Скриншот.
5. Esc → вернуться в overview.
6. Кликнуть `team-assistant` → раскрылся. Скриншот.
7. Кликнуть `Global Assistant` → раскрылся, чат теперь полноразмерный (8×7), видны все сообщения. Скриншот.
8. Кликнуть `Инфополе` → НИЧЕГО не происходит (sketch не focusable). 
9. Из focus state кликнуть другой домен напрямую (без Esc) — должен переключиться focus без промежуточного overview.
10. Console clean.
11. Прибить сервера или оставить — на усмотрение.

Скриншоты — в `01_projects/cowork-assistant/02_design/prototypes/main-assistant/project/screenshots/inc4-*.png`.

Коммит не нужен — верификация.

---

## Self-Review

**Spec coverage:**
- §1 цель (любой домен focus-able, Global тоже) → utils/layout.ts + App.tsx + Task 4.2 шаги 4,5,6,7.
- §2 удалить хардкод и `label-dev` → Task 4.1 (sweep по App.tsx).
- §3 sketch не focus-able → `isFocusable` в utils/layout.ts.
- §4 escape работает на любой focused state → useEffect window.keydown остался.

**Placeholder check:** код полный.

**Type consistency:** `Span`, `Layout` — из `utils/layout.ts`, экспортятся типы. `Domain.kind` — string union включающий `global|group|project|sketch`. `KIND_PRIORITY` — Record по этим ключам.

---

*Конец плана Инкремента 4.*
