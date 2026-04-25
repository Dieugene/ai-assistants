# Cowork Assistant — Implementation Plan (Increment 5)

> REQUIRED SUB-SKILL: superpowers:subagent-driven-development.

**Goal:** Закрыть визуал MVP-0 — после Inc 5 к раскладке/анимациям/чату-как-панели возвращаться не нужно. Девять пунктов из согласованного скоупа: adaptive focus-layout под kind+content, чат как приоритетный upper-left блок, визуальная дифференциация типов, иерархия через `parent_id`, **трёхуровневая хореография selection/focus/expand**, container queries по уровням, плотная иерархическая раскладка через **squarified treemap**, стиль чата по §3.8, развёрнутые мини-панели в group focus.

**Architecture:**
- `utils/layout.ts` эволюционирует: вместо двух функций — модуль с типизированными размер-классами (`compact|standard|wide|hero`), per-kind weights, и **treemap-калькулятором** для трёх состояний viewport.
- Новый модуль `frontend/src/utils/treemap.ts` — обёртка над `d3-hierarchy` + `d3-treemap`, считает `Map<id, {x, y, w, h}>` для текущего ViewState и viewport.
- Никаких новых Pydantic-моделей и backend-изменений — все данные уже есть в `/api/domains` (поле `parent_id` уже в манифесте после Inc 3).
- `useFLIP`-подход (либо WAAPI с явной интерполяцией) применяется к плиткам, абсолютно позиционированным внутри `.bento`-контейнера: при смене ViewState мы пересчитываем treemap, запоминаем bbox до/после, анимируем `transform: translate3d(...) scale(...)` spring 400 ms.
- Все панели (`ProjectPanel`, `GroupPanel`, `GlobalAssistantPanel`) переходят на единый паттерн «split-layout focused state»: `chat-column` слева, `meta-column` справа/снизу, размещение через CSS flex/grid + container queries.
- Container queries: расширяем существующий блок в `home-canvas.css` до полной матрицы compact/standard/wide/hero — независимо от treemap, по реальному размеру плитки.
- Sketches (kind=`sketch`) и kind="config-only without paths" получают визуально иной treatment — приглушённый фон + dashed border + decorative monogram.
- Mini-panels суб-доменов: новый компонент `MiniPanel` с уровнями density (`compact` / `expanded`), используется в group focus и в expand-канвасе.
- Expand state — отдельный полный canvas для домена (концепт §3.6 «zoom-in to Domain canvas»). Возврат — Esc или ×.

**Tech:** React-only + минимальные новые deps:
- `d3-hierarchy` + `d3-treemap` (~30 KB суммарно gzip) — squarified treemap.
- Анимация — Web Animations API + ручной spring через `requestAnimationFrame` для FLIP. Framer Motion НЕ добавляем.

**Tests:** vitest юнит-тесты для всех функций layout (`getNaturalWeight`, `pickSizeClass`, `computeTreemap`, hierarchical filter, ViewState reducer); визуальные верификации через chrome-devtools MCP.

**Previous HEAD:** Inc 4 done. Бэкап перед Inc 5: tag `inc4-stable`, branch `inc5-treemap`.

**Fallback (escape hatch):** Если squarified treemap не зайдёт по UX или анимации (например, прыгающие пропорции при focus на ребёнке группы) — запасной план Б: вернуться на CSS Grid с вычисляемыми `grid-column`/`grid-row` spans от focus-distance (focused → большой span, sibling → нормальный, parent-sibling → маленький). Не описываем здесь подробно — просто отмечаем как escape hatch и инициируем при провале вариант А: `git checkout main && git branch -D inc5-treemap && git checkout -b inc5-grid`.

---

## Принципы, термины и state machine

### Три уровня interaction (selection / focus / expand)

В Inc 5 различаем ТРИ уровня взаимодействия с панелью. Все три уже частично существуют в коде; задача — формализовать и довести до кондиции.

| Уровень    | Триггер                                  | Поведение панели                                                                  | Поведение остальных                                |
|------------|-------------------------------------------|------------------------------------------------------------------------------------|----------------------------------------------------|
| **selection** | Click в `MicroInput` свёрнутой панели    | Keyboard focus в input. Никаких визуальных изменений на уровне плитки.            | Не меняются.                                       |
| **focus**     | Single click по панели (вне input)       | Растёт до natural focus size. Внутри — split-layout (chat upper-left + meta).     | Sibling'и сжимаются «нормально», parent-sibling'и — «сильнее». Все остаются видны. |
| **expand**    | Click по icon ⤢ в углу focused-панели    | Полноэкранный Domain canvas (§3.6). Sub-panels раскрыты крупно.                   | Скрыты (не рендерятся).                            |

Selection покрыт существующим `MicroInput` — никаких новых state-машин или treatment'ов на плитке. Просто упоминание для полноты модели.

Focus — основной сценарий Inc 5. Многоуровневое сжатие соседей: если focused = ребёнок группы, его siblings (того же родителя) сжаты до compact, а siblings родителя (на 1 уровень выше) сжаты ещё сильнее.

Expand — переход к Domain canvas. Возврат: Esc → focus → overview. Каждый Esc отступает на один уровень.

### State в App.tsx

```ts
type ViewState = {
  focusedId: string | null;
  expandedId: string | null;
};

// Производные состояния:
// - focusedId === null && expandedId === null  → 'overview'
// - focusedId !== null && expandedId === null  → 'focused'
// - expandedId !== null                          → 'expanded' (focusedId сохраняется для Esc-возврата)
```

### Esc-иерархия

Esc-handler в `App.tsx`:
```ts
function handleEsc() {
  if (expandedId !== null) {
    setExpandedId(null);     // expand → focus
    return;
  }
  if (focusedId !== null) {
    setFocusedId(null);      // focus → overview
    return;
  }
  // overview — ничего
}
```

Кнопка ⤢ в углу focused PanelHead — устанавливает `expandedId = focusedId`. Кнопка × в углу expanded canvas — `setExpandedId(null)`.

### Размерные классы (§3.7)

```ts
type SizeClass = 'compact' | 'standard' | 'wide' | 'hero';
```

Привязка содержимого к классу (для container queries):
- `compact` (≤260×≤260 px): имя + continuity (1 строка) + 1-2 кнопки.
- `standard` (~360×~360): + ResourceRow + SessionButtons + MicroInput.
- `wide` (≥520×≥360): + раскрытые мини-панели / расширенные ResourceRow.
- `hero` (≥520×≥520 или специально для focus): + полноценный chat scroll + ChatInput.

Container queries в CSS триггерятся по реальному размеру, который теперь приходит из treemap.

### Естественные веса (natural weights) по kind

Treemap раскладывает плитки пропорционально весам. Веса задаются per-kind и per-state.

| kind        | overview weight | focused-self weight | sibling-of-focused weight | parent-sibling weight |
|-------------|-----------------|---------------------|----------------------------|------------------------|
| `global`    | 4               | 6 × base            | 1 × base                   | 0.5 × base             |
| `group`     | 4               | 6 × base            | 1 × base                   | 0.5 × base             |
| `project`   | 3               | 6 × base            | 1 × base                   | 0.5 × base             |
| `sketch`    | 1.5             | n/a (не focusable)  | 1 × base                   | 0.5 × base             |

`base` — выбирается так, чтобы базовый non-focused weight давал «нормальную» площадь. Конкретные коэффициенты определяются эмпирически (см. Block 4); таблица — стартовые значения.

В expanded state — focused получает весь viewport, остальные не рендерятся (treemap не считается).

### Иерархия (§3.4, пункт 4 скоупа)

Top-level: домены, у которых `parent_id === null` ИЛИ `parent_id === 'global-assistant'`.
Child-домены НЕ рисуются как top-level карточки; они появляются:
- как мини-панели внутри родителя в focused-state родителя;
- как полноценные плитки внутри родителя в expand-state родителя.

В treemap иерархия выражается напрямую: `d3-hierarchy` строит дерево от virtual root → top-level → children. Padding между уровнями задаётся через `paddingTop` / `paddingInner` / `paddingOuter`.

### Чат — приоритетный upper-left

В focused state любой панели (project, group, global): chat-блок занимает левую колонку focused-панели. Высота чата — по контенту (если history короткая, чат не растягивается). См. Block 3.

---

## Структура работы

9 блоков, 0.5–1.5 дня каждый, от фундамента к надстройке:

1. **Block 1 — Размер-классы и natural weights (фундамент типов).** ~0.5 дня.
2. **Block 2 — Hierarchy filter в overview (parent_id).** ~0.5 дня.
3. **Block 3 — Split-layout focused panel (chat upper-left).** ~1 день.
4. **Block 4 — Treemap layout engine (squarified, d3).** ~1.5 дня.
5. **Block 5 — Container queries матрица (compact/standard/wide/hero).** ~1 день.
6. **Block 6 — Visual differentiation (hero global + infra-treatment for sketches/config-only).** ~0.5 дня.
7. **Block 7 — FLIP анимация переездов (focus ↔ overview) + group mini-panels density.** ~1 день.
8. **Block 8 — Стиль чата как панели (§3.8) + плейсхолдеры.** ~0.5 дня.
9. **Block 9 — Expand state + Esc-иерархия + Domain canvas.** ~1 день.

Финал: **Verification end-to-end** (~0.5 дня).

Итого: ~7.5 дней работы.

---

## Block 1 — Размер-классы и natural weights

**Цель.** Ввести типизацию `SizeClass`, заменить span-константы на **weights** (для treemap). Подготовить почву для всего дальнейшего.

**Что меняем:**

`frontend/src/utils/layout.ts`:
- Добавить `export type SizeClass = 'compact' | 'standard' | 'wide' | 'hero'`.
- Удалить `NATURAL_SIZE` в форме `{cols, rows}`. Вместо этого:
  ```ts
  export type WeightProfile = {
    overview: number;
    focusedSelf: number;
    siblingOfFocused: number;
    parentSibling: number;
  };
  export const NATURAL_WEIGHT: Record<DomainKind, WeightProfile> = {
    global:  { overview: 4,   focusedSelf: 24, siblingOfFocused: 1,   parentSibling: 0.5 },
    group:   { overview: 4,   focusedSelf: 24, siblingOfFocused: 1,   parentSibling: 0.5 },
    project: { overview: 3,   focusedSelf: 18, siblingOfFocused: 1,   parentSibling: 0.5 },
    sketch:  { overview: 1.5, focusedSelf: 0,  siblingOfFocused: 1,   parentSibling: 0.5 },
  };
  ```
  (Числа — стартовые. Откалибровать в Block 4 после первой имплементации treemap.)
- `pickSizeClass(width: number, height: number): SizeClass` — по реальным px из treemap-результата (нужна для data-attributes и тестов; CSS-переключения идут через container queries независимо).
- `SLOTS_FOCUS` удаляется.

`frontend/src/types/domain.ts`: проверить наличие `parent_id?: string | null` и `order?: number` — добавить если отсутствуют.

**Тесты (новый файл `frontend/src/utils/__tests__/layout.test.ts`):**
Если в проекте ещё не настроен vitest:
```bash
npm i -D vitest @vitest/ui jsdom
```
Добавить в `package.json` script `"test": "vitest"`.
- `pickSizeClass(220, 220)` → `'compact'`.
- `pickSizeClass(360, 360)` → `'standard'`.
- `pickSizeClass(700, 700)` → `'hero'`.
- `pickSizeClass(560, 360)` → `'wide'`.
- Вес для focused project выше чем для sibling.

**Критерии done:**
- `npm run typecheck` чистый.
- vitest проходит.
- Никаких визуальных изменений (этот блок чисто инфраструктурный).

---

## Block 2 — Hierarchy filter в overview (parent_id)

**Цель.** Закрыть пункт 4 скоупа: домены с `parent_id != null && != 'global-assistant'` НЕ рисуются на верхнем уровне. Сейчас работает только для статичной иерархии `ai-assistants`; надо обобщить через `parent_id`.

**Что меняем:**

`frontend/src/utils/layout.ts`:
- `export function topLevelDomains(all: Domain[]): Domain[]` — фильтрует `d.parent_id == null || d.parent_id === 'global-assistant'`.
- `export function childrenOf(all: Domain[], parentId: string): Domain[]` — для построения hierarchy в treemap.
- В `renderOrder(domains, viewState)` — использовать новую функцию: для overview `topLevelDomains`; для focus — top-level + дети focused если он group; для expand — focused + его непосредственные дети.

`frontend/src/App.tsx`: ничего не меняется (всё через `utils/layout.ts`).

**Проверка данных:** Прогнать backend, посмотреть `GET /api/domains` — у субдоменов `ai-assistants` уже должно быть `parent_id: "ai-assistants"`. Если нет — это баг Inc 3, фиксим в backend (но скорее всего есть).

**Тесты:**
- `topLevelDomains` фильтрует child домены: дать массив с 3 top-level + 2 child, ожидать длину 3.
- `topLevelDomains` оставляет домены с `parent_id === 'global-assistant'`.
- `childrenOf(domains, 'ai-assistants')` возвращает все 4 субдомена.

**Критерии done:**
- Если добавить тестовый манифест с `parent_id: 'economic-magazine'`, он не появляется в overview, но появляется в детях `economic-magazine`.
- Визуально overview не меняется.

---

## Block 3 — Split-layout focused panel (chat upper-left)

**Цель.** Закрыть пункт 2 скоупа: чат — upper-left приоритетный блок focused-панели; высота чата по контенту, не на всю высоту панели; meta-блоки справа/снизу.

**Что меняем:**

`frontend/src/components/panels/ProjectPanel.tsx` — переписать focused-ветку:
```tsx
{focused ? (
  <div className="panel-focused-grid">
    <div className="focused-chat-col">
      <FocusChat ... />
    </div>
    <div className="focused-meta-col">
      <ContinuityNote>{domain.continuity}</ContinuityNote>
      <ResourceRow domain={domain} />
      <SessionButtons sessions={domain.sessions} />
    </div>
  </div>
) : ( ...прежний collapsed... )}
```
PanelHead остаётся над split (общий заголовок). В focused-state PanelHead дополнительно содержит кнопку ⤢ (см. Block 9).

`GlobalAssistantPanel.tsx` — для global focused split не нужен в строгом виде (чат доминирует), но кнопка ⤢ должна быть. Compact chat-scroll в overview уже работает, проверить.

`GroupPanel.tsx` focused-ветка:
```tsx
{focused ? (
  <div className="panel-focused-grid panel-focused-grid--group">
    <div className="focused-chat-col">
      <FocusChat ... />
    </div>
    <div className="focused-meta-col">
      <ContinuityNote>{domain.continuity}</ContinuityNote>
      <ResourceRow domain={domain} />
      <SessionButtons shared={domain.sessionShared ?? null} />
      <div className="sub-grid sub-grid--expanded">
        {domain.children.map(ch => <MiniPanel key={ch.id} sub={ch} density="expanded" />)}
      </div>
    </div>
  </div>
) : ( ... )}
```
Density мини-панелей — деталь Block 7.

`home-canvas.css` — добавить:
```css
.panel-focused-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
  gap: 14px;
  flex: 1 1 auto;
  min-height: 0;
}
.focused-chat-col {
  display: flex; flex-direction: column;
  min-height: 0; min-width: 0;
}
.focused-chat-col .focus-chat {
  margin-top: 0; padding-top: 0; border-top: none;
  flex: 1 1 auto;
}
.focused-meta-col {
  display: flex; flex-direction: column; gap: 10px;
  min-width: 0; min-height: 0; overflow-y: auto;
}
.panel-focused-grid--group {
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
}
@container (max-width: 460px) {
  .panel-focused-grid { grid-template-columns: 1fr; grid-template-rows: auto auto; }
  .focused-meta-col { max-height: 40%; }
}
```

**Чат высотой по контенту.** Скроллер — `flex: 0 1 auto`, остаток отдаётся вниз / в meta. Альтернатива (простая): оставить `flex: 1 1 auto`, split-layout сам ограничит bbox.

**Тесты:** Юнит-тестов нет, верификация через chrome-devtools.

**Критерии done:**
- Во всех focused project/group/global чат — приоритетный левый блок.
- Continuity + resources справа, не «уехали под чат».
- При уменьшении ширины focused split падает в одну колонку.

---

## Block 4 — Treemap layout engine (squarified, d3)

**Цель.** Заменить CSS Grid и старый `focusLayout` на squarified treemap. Раскладывать плитки иерархически с весами per ViewState. Это фундамент для пункта 1 (adaptive focus) и пункта 7 (плотная упаковка) скоупа.

**Решение:** `d3-hierarchy` + `d3-treemap`. Squarified — стандартный алгоритм, даёт прямоугольники близкие к квадратам, без дыр. Иерархия — нативно: parent содержит children внутри своего bounding-box; padding-top родителя оставляет место под «шапку группы».

**Установить:**
```bash
npm i d3-hierarchy d3-treemap
npm i -D @types/d3-hierarchy @types/d3-treemap
```
(~30 KB gzip совокупно.)

**Новый модуль `frontend/src/utils/treemap.ts`:**

```ts
import { hierarchy, treemap, treemapSquarify } from 'd3-hierarchy';
import type { Domain } from '../types/domain';
import { NATURAL_WEIGHT, type WeightProfile } from './layout';

export type Rect = { x: number; y: number; w: number; h: number };
export type ViewState = { focusedId: string | null; expandedId: string | null };
export type Viewport = { width: number; height: number };

export function computeTreemap(
  domains: Domain[],
  view: ViewState,
  viewport: Viewport,
): Map<string, Rect> {
  // expanded — особый случай: только expanded, на весь viewport
  if (view.expandedId !== null) {
    return new Map([[view.expandedId, { x: 0, y: 0, w: viewport.width, h: viewport.height }]]);
  }

  // 1. Построить tree из domains через parent_id
  const root = buildHierarchy(domains, view);

  // 2. Назначить weights через .sum() (учитывает focus distance)
  root.sum(node => weightFor(node.data, view));

  // 3. Squarified treemap
  const layout = treemap<DomainNode>()
    .size([viewport.width, viewport.height])
    .paddingOuter(8)
    .paddingInner(8)
    .paddingTop(node => node.children ? 32 : 0)  // место под шапку группы
    .tile(treemapSquarify)
    .round(true);

  layout(root);

  // 4. Собрать Map<id, Rect> из leaves+internal
  const result = new Map<string, Rect>();
  root.each(node => {
    if (node.data.id) {
      result.set(node.data.id, {
        x: node.x0,
        y: node.y0,
        w: node.x1 - node.x0,
        h: node.y1 - node.y0,
      });
    }
  });
  return result;
}

function weightFor(d: Domain, view: ViewState): number {
  const profile = NATURAL_WEIGHT[d.kind];
  if (view.focusedId === null) return profile.overview;
  if (d.id === view.focusedId) return profile.focusedSelf;
  // sibling-of-focused vs parent-sibling — определяется по distance в дереве
  const distance = focusDistance(d, view.focusedId);
  if (distance === 1) return profile.siblingOfFocused; // тот же parent
  if (distance === 2) return profile.parentSibling;    // дядя
  return profile.parentSibling * 0.5;                  // ещё дальше
}
```

`buildHierarchy` собирает виртуальный root, под ним top-level домены, под каждым — его children по `parent_id`. Узлы без id (root) пропускаются при сборе результата.

**Использование в `App.tsx`:**

```tsx
const viewport = useViewportSize(); // ResizeObserver на .bento
const layout = useMemo(
  () => computeTreemap(domains, { focusedId, expandedId }, viewport),
  [domains, focusedId, expandedId, viewport.width, viewport.height],
);
```

**Render — absolute positioning внутри `.bento`:**

```tsx
<div className={`bento bento--${viewMode}`}>
  {visibleDomains.map(d => {
    const rect = layout.get(d.id);
    if (!rect) return null;
    return (
      <Tile
        key={d.id}
        domain={d}
        style={{
          position: 'absolute',
          transform: `translate3d(${rect.x}px, ${rect.y}px, 0)`,
          width: rect.w,
          height: rect.h,
        }}
      />
    );
  })}
</div>
```

`.bento` теперь `position: relative; width: 100%; height: 100%;` (не Grid).

**Padding между уровнями:** `paddingTop` для узлов с children — 32 px резервируется под «шапку группы» (имя + continuity-line). Этот контейнер визуально оформляется как wrap вокруг детей, рендерится отдельным компонентом `<GroupContainer>` либо через CSS `::before` на родительской плитке.

**Тесты (`frontend/src/utils/__tests__/treemap.test.ts`):**
- `computeTreemap` для overview даёт rects, сумма площадей ≈ viewport (с учётом padding).
- `computeTreemap` с `focusedId` — rect для focused в разы больше rect siblings.
- `computeTreemap` с `expandedId` — Map содержит ровно один rect, равный viewport.
- Иерархия: при focused = ребёнке группы, rect parent больше чем rect parent-siblings.
- `weightFor` возвращает корректные значения для каждого distance.

**Критерии done:**
- `npm run typecheck` чистый.
- vitest зелёный.
- Визуально: overview даёт плотную раскладку без дыр.
- Focus на project — focused большая, sibling'и сжались, parent-siblings (если есть) ещё компактнее.

---

## Block 5 — Container queries матрица

**Цель.** Закрыть пункт 6 скоупа: содержимое каждой панели адаптируется под её текущий размер через CSS container queries (без JS). Размер плитки теперь приходит из treemap — значит container query работает по реальному рендеренному размеру.

**Что меняем:**

`frontend/src/styles/home-canvas.css` — переписать секцию container queries в стройную матрицу:

```css
.panel { container-type: inline-size; }

/* === COMPACT (≤280 px width OR ≤240 px height) === */
@container (max-width: 280px), (max-height: 240px) {
  .panel { padding: 10px 12px; gap: 6px; }
  .panel-eyebrow { display: none; }
  .panel-stale-chip { display: none; }
  .resources { display: none; }
  .sessions-row { display: none; }
  .micro-input { display: none; }
  .continuity-text { font-size: 12px; -webkit-line-clamp: 2; display: -webkit-box; -webkit-box-orient: vertical; overflow: hidden; }
  .panel-title { font-size: 14px; }
}

/* === STANDARD (~300-460 px) — default styles === */
@container (min-width: 280px) and (max-width: 460px) {
  /* default — всё видно */
}

/* === WIDE (≥460 px) === */
@container (min-width: 460px) {
  .panel-title { font-size: 19px; }
  .continuity-text { font-size: 14px; -webkit-line-clamp: 3; }
  .sub-grid { grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); }
}

/* === HERO (≥640 px ИЛИ focused) === */
@container (min-width: 640px) {
  .panel-title { font-size: 24px; }
  .continuity-text { font-size: 16px; line-height: 1.5; }
}

/* === Высота: компактные по высоте === */
@container (max-height: 200px) {
  .continuity-text { -webkit-line-clamp: 1; }
  .sessions-row .session-btn:nth-child(n+2) { display: none; }
}
@container (max-height: 140px) {
  .continuity { display: none; }
  .panel-eyebrow { display: none; }
}
```

**Принцип:** ВСЕ переключения уровней detail — через CSS, не через React state и не через `focused` prop. Единственное что осталось управляться через JS — это «должен ли FocusChat вообще рендериться или это collapsed-state».

**Что НЕ удалять:** существующие 5 уровней — они работают. Просто упорядочить пороги, чтобы согласовались с natural weights из Block 1 и реальными размерами от treemap.

**Тесты:** chrome-devtools — resize tile вручную, проверить плавную смену детализации.

**Критерии done:**
- Resize tile даёт плавную смену.
- Никакого «прыжка» между порогами.
- Container queries срабатывают по реальному рендер-размеру, не по `focused` пропу.

---

## Block 6 — Visual differentiation (hero global + infra-treatment)

**Цель.** Закрыть пункт 3 скоупа: визуальная дифференциация типов в overview.

**Что меняем:**

`frontend/src/styles/home-canvas.css`:

```css
.tile--global {
  background: var(--bg-elevated);
  border-color: var(--accent-soft);
  box-shadow: var(--shadow-2);
}
.tile--global .panel-title em {
  font-variation-settings: "SOFT" 50, "WONK" 1, "opsz" 144;
}

.tile--project { /* без изменений */ }

.tile--sketch {
  background: transparent;
  border-style: dashed;
  border-color: var(--border);
  box-shadow: none;
}
.tile--sketch .panel-title {
  font-family: var(--font-mono);
  font-size: 13px;
  font-weight: 500;
  color: var(--text-secondary);
  letter-spacing: 0.02em;
  text-transform: lowercase;
}
.tile--sketch .continuity {
  background: transparent;
  border-left: 2px solid var(--text-muted);
  padding: 6px 10px;
}
.tile--sketch .continuity-text {
  font-style: normal;
  font-family: var(--font-sans);
  font-size: 12px;
  color: var(--text-muted);
}
```

**Расширение treatment'а:** «config-only без paths» — это домены kind=`project` или `group`, у которых `paths` пустой массив. Решение для Inc 5: добавить функцию `getVisualClass(d)`:
```ts
export function getVisualClass(d: Domain): 'global'|'project'|'group'|'sketch'|'infra' {
  if (d.kind === 'sketch') return 'sketch';
  if (d.kind !== 'global' && (!d.paths || d.paths.length === 0)) return 'infra';
  return d.kind;
}
```
В `Tile` компоненте: `tile--${getVisualClass(domain)}`.

```css
.tile--infra {
  background: var(--bg-primary);
  border-color: var(--border);
  border-style: dashed;
}
.tile--infra .panel-title {
  font-family: var(--font-sans);
  font-size: 14px;
  font-weight: 500;
  color: var(--text-secondary);
}
```

**Тесты:**
- `getVisualClass({kind:'sketch',...})` → `'sketch'`.
- `getVisualClass({kind:'project',paths:[]})` → `'infra'`.
- `getVisualClass({kind:'project',paths:[{...}]})` → `'project'`.
- `getVisualClass({kind:'global',...})` → `'global'`.

**Критерии done:**
- Global отчётливо «hero» в overview.
- Sketches/Инфополе/Коммуникации выглядят как infra.
- Project карточки — рабочие, выделенные.

---

## Block 7 — FLIP анимация переездов + group mini-panels density

**Цель.** Закрыть пункт 5 скоупа: плитки **плавно переезжают и меняют размер** при смене ViewState (overview ↔ focus). НИЧЕГО не fade-out — все плитки остаются видны, они изменяют положение и пропорции по spring 400 ms. Также — пункт 9: полные мини-панели в развёрнутом group focus.

**Семантика (перечитав §3.7 в новой редакции):**
- **Overview**: все top-level панели видны, упакованы плотно через treemap.
- **Focus**: все панели всё ещё видны, но focused разрослась, sibling'и нормально-сжаты, parent-siblings сильно-сжаты.
- **Smooth transition**: spring 400 ms; каждая плитка интерполирует свой rect от старого treemap-результата к новому.

### Часть A: FLIP / WAAPI choreography

Подход FLIP: при изменении `viewState`:
1. Перед обновлением state — снять `getBoundingClientRect()` всех плиток (`firstRects`).
2. Обновить state → React пересчитывает treemap → плитки получают новые `transform`.
3. После commit (через `useLayoutEffect`) — снять `lastRects`. Для каждой плитки: применить инверс-transform (`translate(dx, dy) scale(sx, sy)`), потом анимировать к identity через WAAPI.

`frontend/src/hooks/useFLIP.ts` (расширить или переписать):
```ts
export function useTreemapFLIP(
  containerRef: RefObject<HTMLElement>,
  layout: Map<string, Rect>,
  deps: unknown[],
) {
  const prevLayoutRef = useRef<Map<string, Rect>>(new Map());
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const prev = prevLayoutRef.current;
    container.querySelectorAll<HTMLElement>('[data-tile-id]').forEach(el => {
      const id = el.dataset.tileId!;
      const before = prev.get(id);
      const after = layout.get(id);
      if (!before || !after) return;
      const dx = before.x - after.x;
      const dy = before.y - after.y;
      const sx = before.w / after.w;
      const sy = before.h / after.h;
      el.animate(
        [
          { transform: `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})` },
          { transform: 'translate3d(0,0,0) scale(1,1)' },
        ],
        { duration: 400, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' },
      );
    });
    prevLayoutRef.current = new Map(layout);
  }, deps);
}
```

В `App.tsx`:
```tsx
useTreemapFLIP(bentoRef, layout, [focusedId, expandedId, viewport.width]);
```

Базовый CSS на `.tile` — НЕ ставить `transition: transform`, иначе будет конфликт с WAAPI. Только ставить `position: absolute` + raw `transform` через style.

### Часть B: Group mini-panels density

`frontend/src/components/panels/GroupPanel.tsx`:
- `MiniProject` переименовать в `MiniPanel`, принимать `density: 'compact' | 'expanded'`.
- В collapsed group: только имя + (опционально) session-индикатор.
- В expanded group (focus): имя + 2 строки continuity + 1-2 resource links.

```tsx
function MiniPanel({ sub, density }: { sub: SubDomain; density: 'compact' | 'expanded' }) {
  return (
    <div className={`mini mini--${density}`}>
      <div className="mini-head">
        <div className="mini-name">{sub.name}</div>
        {sub.session && <span className="mini-session">…</span>}
      </div>
      {density === 'expanded' && (
        <>
          <div className="mini-continuity">{sub.continuity}</div>
          <div className="mini-meta">
            {sub.branch && <span><Icon name="git-branch" /> {sub.branch}</span>}
            {sub.paths[0] && <span className="mini-path">{sub.paths[0].label}</span>}
          </div>
        </>
      )}
    </div>
  );
}
```
Density: `density={focused ? 'expanded' : 'compact'}`.

CSS — добавить `.mini--compact` (более узкий padding).

**Тесты:**
- Юнит: уже покрыт через `computeTreemap` тесты в Block 4.
- Визуально: zoom-in на economic-magazine — соседи **остаются видны и переезжают** (не исчезают); focused растёт spring'ом.
- Визуально: focus на ребёнке группы — parent-siblings заметно сильнее сжаты, чем siblings внутри группы.
- Визуально: Esc — все возвращаются к overview-местам по spring.

**Критерии done:**
- При focus видны ВСЕ панели, но размеры по иерархии.
- Spring 400 ms заметен на zoom-in/out.
- Mini-panels в expanded group дают continuity + 1-2 ссылки.
- Mini-panels в compact group — только имя.

---

## Block 8 — Стиль чата как панели (§3.8) + плейсхолдеры

**Цель.** Закрыть пункт 8 скоупа: имя агента в Display Serif, плейсхолдер «Что в фокусе?» / «Чем занимаемся?», контекстный чип под input.

**Что меняем:**

`frontend/src/components/primitives/PanelHead.tsx` — уже использует `font-display` (Fraunces). Проверить что для chat-блока в focused-state имя агента крупное и Fraunces (Block 5 container query `min-width: 640px` поднимает до 24 px).

`frontend/src/components/chat/ChatInput.tsx`:
- Принимать опциональный `scopeChip?: string`. Если задан — рендерить под textarea:
```tsx
{scopeChip && (
  <div className="chat-scope-chip">
    <Icon name="scope" size={9} color="var(--text-muted)" />
    scope: {scopeChip}
  </div>
)}
```

`frontend/src/components/chat/FocusChat.tsx`:
- Принимать `scopeChip?: string`, прокидывать в ChatInput.

`ProjectPanel.tsx` / `GroupPanel.tsx`:
- Передавать `scopeChip`. Алгоритм: если есть parent — `${parentName}/${name}`, иначе `${name}`.

CSS:
```css
.chat-scope-chip {
  display: inline-flex; align-items: center; gap: 4px;
  font-family: var(--font-mono); font-size: 10px;
  color: var(--text-muted);
  padding: 2px 7px; border-radius: 999px;
  background: var(--bg-sunken); border: 1px solid var(--border);
  margin-top: 6px;
  align-self: flex-start;
}
```

Плейсхолдер: рандомизация при mount focused panel, фиксируется на сессию:
```ts
const PLACEHOLDERS = ['что в фокусе?', 'чем занимаемся?'];
const placeholder = useMemo(() => PLACEHOLDERS[Math.floor(Math.random()*2)], []);
```

`GlobalAssistantPanel.tsx` — уже плейсхолдер «что в фокусе?» — оставить.

**Тесты:**
- Визуально: focus на economic-magazine. Имя в Fraunces. ChatInput плейсхолдер — один из двух. Под input — chip «scope: economic-magazine».
- При иерархии: chip покажет «scope: ai-assistants/cowork-assistant».

**Критерии done:**
- Имя агента в заголовке focused-панели — Fraunces.
- Плейсхолдер один из «что в фокусе?» / «чем занимаемся?».
- Под textarea видим scope chip.

---

## Block 9 — Expand state + Esc-иерархия + Domain canvas

**Цель.** Третий уровень interaction (expand) — переход к полноэкранному Domain canvas (концепт §3.6 «zoom-in to Domain canvas»). Только expand-домен виден; sub-panels (если есть) рендерятся крупно.

**Что меняем:**

### State в App.tsx

```tsx
const [focusedId, setFocusedId] = useState<string | null>(null);
const [expandedId, setExpandedId] = useState<string | null>(null);

useEffect(() => {
  function onKey(e: KeyboardEvent) {
    if (e.key !== 'Escape') return;
    if (expandedId !== null) { setExpandedId(null); return; }
    if (focusedId !== null) { setFocusedId(null); return; }
  }
  window.addEventListener('keydown', onKey);
  return () => window.removeEventListener('keydown', onKey);
}, [focusedId, expandedId]);

const viewMode: 'overview'|'focused'|'expanded' =
  expandedId !== null ? 'expanded' :
  focusedId !== null ? 'focused' : 'overview';
```

### Кнопка ⤢ в PanelHead

`PanelHead.tsx` — добавить prop `onExpand?: () => void`. Если задан — рендерить иконку ⤢ в правом верхнем углу:
```tsx
{onExpand && (
  <button className="panel-expand-btn" onClick={onExpand} aria-label="Expand">
    <Icon name="maximize" size={14} />
  </button>
)}
```
В focused-варианте `ProjectPanel`/`GroupPanel`/`GlobalAssistantPanel` — передавать `onExpand={() => setExpandedId(domain.id)}`.

### Expanded canvas

`frontend/src/components/canvas/DomainCanvas.tsx` — новый компонент:
```tsx
function DomainCanvas({ domain, allDomains, onClose }: Props) {
  const children = childrenOf(allDomains, domain.id);
  return (
    <div className="domain-canvas">
      <header className="domain-canvas-head">
        <h1 className="domain-canvas-title">{domain.name}</h1>
        <button onClick={onClose} aria-label="Close">×</button>
      </header>
      <div className="domain-canvas-body">
        {/* большой чат + meta слева, sub-panels крупно справа */}
        <FocusChat ... />
        {children.length > 0 && (
          <div className="domain-canvas-children">
            {children.map(c => <Tile key={c.id} domain={c} ... />)}
          </div>
        )}
      </div>
    </div>
  );
}
```
В `App.tsx`:
```tsx
{viewMode === 'expanded' && expandedDomain && (
  <DomainCanvas
    domain={expandedDomain}
    allDomains={domains}
    onClose={() => setExpandedId(null)}
  />
)}
```
`.bento` в режиме expanded — скрыт (`display: none`) или прозрачен под канвасом.

### CSS

```css
.bento--expanded { display: none; }
.domain-canvas {
  position: fixed; inset: 0;
  background: var(--bg-primary);
  z-index: 100;
  display: flex; flex-direction: column;
  animation: canvasIn 320ms cubic-bezier(0.32, 0.72, 0, 1);
}
@keyframes canvasIn {
  from { opacity: 0; transform: scale(0.98); }
  to { opacity: 1; transform: scale(1); }
}
.panel-expand-btn {
  position: absolute; top: 8px; right: 8px;
  background: transparent; border: none; cursor: pointer;
  color: var(--text-muted);
  opacity: 0;
  transition: opacity 200ms;
}
.panel:hover .panel-expand-btn,
.panel:focus-within .panel-expand-btn { opacity: 1; }
```

### Тесты

- Юнит: ViewState reducer — Esc последовательно сбрасывает expandedId → focusedId → стоп.
- Визуально: focus на economic-magazine → клик ⤢ → полноэкранный canvas с большим чатом. Esc → focus. Esc → overview.
- Для group (ai-assistants): expand → канвас с детьми крупно.

**Критерии done:**
- Кнопка ⤢ видна на hover focused-панели.
- Click ⤢ → expanded canvas, остальные плитки скрыты.
- Esc-последовательность: expand → focus → overview работает корректно.

---

## Verification end-to-end (ручной чеклист в браузере)

После всех 9 блоков — пройти все 9 пунктов скоупа через chrome-devtools MCP. Скриншоты сохранять в `01_projects/cowork-assistant/02_design/prototypes/main-assistant/project/screenshots/inc5-*.png`.

| # | Что проверяем | Как проверяем |
|---|---|---|
| 1 | **Adaptive focus-layout под kind+content.** | Click на Global → панель пропорциональна natural weight global. Click на economic-magazine → focused большая square. Click на ai-assistants → wide с местом под мини-панели. Скриншоты для каждого. |
| 2 | **Чат upper-left, высота по контенту.** | Focus на economic-magazine. Чат — слева сверху. Continuity, resources, sessions — справа в meta-column. Высота чата не растягивается на всю панель если history короткая. |
| 3 | **Дифференциация типов.** | Overview screenshot. Global hero — выделен размером + теплым фоном + Display Serif accent. Projects — стандартные карточки. Sketches/Инфополе/Коммуникации — dashed border + приглушённый mono-style title. |
| 4 | **Hierarchy через `parent_id`.** | Overview: 4 субдомена `ai-assistants` НЕ показаны top-level. Focus на `ai-assistants` — мини-панели субдоменов внутри. |
| 5 | **Smooth choreography (focus ↔ overview).** | Click на economic-magazine. Spring ~400ms — focused растёт; **соседи остаются видны и переезжают** (НЕ fade-out). Esc → симметричный возврат. |
| 6 | **Container queries — 4 уровня.** | DevTools resize / focus на разных tiles разного веса: compact (≤280) — только имя+continuity, standard (~360) — +resources+sessions, wide (≥460) — +full continuity+sub-grid raised, hero (≥640) — крупный title. |
| 7 | **Плотная упаковка через treemap.** | Overview: визуально нет пустых клеток, treemap squarified даёт плотную раскладку. Focus state: focused большая, остальные сжаты пропорционально иерархии. |
| 8 | **Стиль чата §3.8.** | Focus на любой project. Имя агента в Fraunces. ChatInput плейсхолдер «что в фокусе?» / «чем занимаемся?». Scope chip под input. |
| 9 | **Group expanded mini-panels.** | Click на ai-assistants. Мини-панели: имя + continuity (2 строки) + 1-2 ссылки. В overview же мини-панели той же группы — только имя. |

### Дополнительные проверки трёх уровней interaction

| Уровень | Проверка |
|---|---|
| **selection** | Click в micro-input на свёрнутой плитке → keyboard focus в input, никаких визуальных изменений на уровне плитки. Можно начать печатать. |
| **focus** | Click на body плитки (вне input, вне ⤢) → плитка растёт, остальные раздвигаются по иерархии. Focus на ребёнке группы → parent-siblings (того же уровня что parent) сжаты заметно сильнее, чем siblings внутри группы. |
| **expand** | На focused — клик ⤢ в правом верхнем углу → полноэкранный Domain canvas. Esc раз → возврат в focus. Esc два → overview. |

### Системные проверки

- Console clean (no errors, no warnings).
- `npm run typecheck` — 0 ошибок.
- `npm run test` — все vitest юниты зелёные (`layout.test.ts`, `treemap.test.ts`).
- `npm run build` — clean.

### Fallback decision point

Если treemap-подход даёт неприемлемые анимации (прыжки пропорций при focus на ребёнке) или squarified выдаёт визуально неприятные пропорции для маленьких весов — переключиться на запасной план Б (CSS Grid с вычисляемыми spans). Решение принимается после Block 4 + Block 7, до начала визуальной полировки.

---

## Self-Review — Spec coverage

| Концепт | Block(s) |
|---|---|
| §3.2 Home canvas — natural weights per kind | Block 1, 4, 6 |
| §3.4 Group panel: expanded mini-panels with continuity | Block 7 (часть B) |
| §3.5 Global Assistant — большой natural hero | Block 1 (NATURAL_WEIGHT.global), Block 6 (visual) |
| §3.6 Recursive panels / zoom-in to Domain canvas | Block 7 (MiniPanel density), Block 9 (expand state) |
| §3.7 Естественный размер + классы + container queries + zoom + плотная раскладка | Block 1, 4, 5, 7 |
| §3.8 Чат как панель — Display Serif + плейсхолдеры + scope chip | Block 8 |
| §3.9 Continuity-заметки | (уже работает; Block 5 даёт truncate в compact) |
| §3.10 Micro-input | (уже работает; selection-уровень покрыт существующим UI) |

Все 9 пунктов скоупа покрыты:
1. → Block 1, 4
2. → Block 3
3. → Block 6
4. → Block 2
5. → Block 7 (FLIP), Block 9 (expand)
6. → Block 5
7. → Block 4 (treemap)
8. → Block 8
9. → Block 7 (часть B)

**Out of scope (не делаем в Inc 5):**
- Tool-use, скилы, bootstrap-флоу через диалог (Inc 6).
- Continuity-генерация (отдельный inc).
- External Context UI (отдельный inc).
- URL-state focus / expand (опц.). По текущей оценке не нужно.

---

*Конец плана Инкремента 5.*
