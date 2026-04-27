import {
  hierarchy,
  treemap,
  treemapSquarify,
  type HierarchyNode,
  type HierarchyRectangularNode,
} from 'd3-hierarchy';
import type { Domain } from '@/types/domain';
import {
  NATURAL_WEIGHT,
  topLevelDomains,
  childrenOf,
  focusBoundsFor,
  activeContext,
} from '@/utils/layout';

export type Rect = { x: number; y: number; w: number; h: number };
export type ViewState = { focusedId: string | null; expandedId: string | null };
export type Viewport = { width: number; height: number };
export type FocusedNaturalSize = { width: number; height: number };

const TILE_GAP = 8;
const GROUP_HEADER_PAD = 32;
// GROUP_HEADER_PAD reserves visual gutter at the top of parent rects.
// No header content is drawn inside the parent rect today — children fill below.

type TreeNode = {
  id: string;
  domain: Domain | null; // null only for virtual root
  children?: TreeNode[];
};

function parentOf(d: Domain): string | null {
  const p = d.parent_id;
  if (p == null) return null;
  if (p === 'global-assistant') return null; // top-level
  return p;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Single source of truth для конфигурации d3-treemap layout: размер региона,
 * paddingInner = TILE_GAP, treemapSquarify, round(true).
 *
 * `opts.paddingOuter` — внешняя рамка региона. Для overview/proportional ветки
 * используется TILE_GAP (рамка поверх viewport). Для L-shape соседних регионов
 * передаётся 0 — внешние margins уже учтены в region rect, и для совмещения
 * визуальной сетки с focused-плиткой соседи должны прижиматься к границам региона.
 *
 * `opts.includeRootHeader` — применять ли GROUP_HEADER_PAD к виртуальному корню
 * (true для overview: header gutter сверху всего viewport). Вложенные группы
 * (depth > 0 с children) всегда получают GROUP_HEADER_PAD — это их визуальный
 * заголовок, не зависящий от расположения.
 */
function runSquarify(
  root: HierarchyNode<TreeNode>,
  w: number,
  h: number,
  opts: { paddingOuter: number; includeRootHeader: boolean } = {
    paddingOuter: TILE_GAP,
    includeRootHeader: true,
  },
): HierarchyRectangularNode<TreeNode> {
  return treemap<TreeNode>()
    .size([w, h])
    .paddingOuter(opts.paddingOuter)
    .paddingInner(TILE_GAP)
    .paddingTop((node) => {
      const hasChildren = (node.children?.length ?? 0) > 0;
      if (!hasChildren) return 0;
      // Корень региона: применять header только если includeRootHeader=true.
      if (node.depth === 0) return opts.includeRootHeader ? GROUP_HEADER_PAD : 0;
      // Вложенные группы (sibling-группа в L-shape, parent-группа в overview): всегда header.
      return GROUP_HEADER_PAD;
    })
    .tile(treemapSquarify)
    .round(true)(root) as HierarchyRectangularNode<TreeNode>;
}

/**
 * Рекурсивно построить TreeNode для домена + всех его потомков (произвольной глубины).
 * `excludeId` исключает узел и его поддерево.
 */
function buildSubTree(domains: Domain[], d: Domain, excludeId: string | null = null): TreeNode | null {
  if (d.id === excludeId) return null;
  const kids = childrenOf(domains, d.id);
  const node: TreeNode = { id: d.id, domain: d };
  const children: TreeNode[] = [];
  for (const k of kids) {
    const sub = buildSubTree(domains, k, excludeId);
    if (sub) children.push(sub);
  }
  if (children.length > 0) node.children = children;
  return node;
}

/**
 * Build a hierarchy: virtual root → top-level domains → их children (по parent_id),
 * рекурсивно произвольной глубины.
 *
 * `excludeId` — если указан, домен с этим id (и любые его потомки) исключаются
 * целиком из дерева. Используется для content-aware focus: focused-плитка
 * получает свою rect отдельно, а соседи пакуются в оставшейся полосе.
 */
function buildTree(domains: Domain[], excludeId: string | null = null): TreeNode {
  const top = topLevelDomains(domains).filter((d) => d.id !== excludeId);
  const root: TreeNode = {
    id: '__root__',
    domain: null,
    children: top
      .map((d) => buildSubTree(domains, d, excludeId))
      .filter((n): n is TreeNode => n !== null),
  };
  return root;
}

/**
 * Distance в иерархии от focused-домена до произвольного:
 *   0 — это сам focused;
 *   1 — sibling (общий parent_id, либо оба top-level);
 *   2 — uncle: один — sibling parent'a другого (у одного из двух parent совпадает с parent родителя другого);
 *   3+ — всё остальное.
 */
export function focusDistance(domain: Domain, focusedId: string, allDomains: Domain[]): number {
  if (domain.id === focusedId) return 0;

  const focused = allDomains.find((d) => d.id === focusedId);
  if (!focused) return 3;

  const fp = parentOf(focused);
  const dp = parentOf(domain);

  // Siblings: общий parent (включая случай оба top-level → parent === null)
  if (fp === dp) return 1;

  // Uncle: domain === parent(focused) или focused === parent(domain),
  // либо parent(domain) === parent(parent(focused)) и т.д.
  // Для двухуровневой иерархии достаточно: parent(domain) пусто и domain.id === fp,
  // либо parent(focused) пусто и focused.id === dp.
  if (fp != null && domain.id === fp) return 2;
  if (dp != null && focused.id === dp) return 2;

  // Sibling-of-parent: оба имеют parent, parent(domain) === parent(parent(focused))
  // Для двухуровневой модели parent(parent(focused)) === null, так что domain top-level + focused имеет parent → 2
  if (dp == null && fp != null) return 2;
  if (fp == null && dp != null) return 2;

  return 3;
}

export function weightFor(d: Domain, view: ViewState, allDomains: Domain[]): number {
  const profile = NATURAL_WEIGHT[d.kind];

  // Overview state: just natural overview weight
  if (view.focusedId === null) {
    return profile.overview;
  }

  const dist = focusDistance(d, view.focusedId, allDomains);
  if (dist === 0) return profile.focusedSelf;
  if (dist === 1) return profile.siblingOfFocused;
  if (dist === 2) return profile.parentSibling;
  return profile.parentSibling * 0.5;
}

/**
 * Считаем суммарный вес узла treemap (сосед + его дети, если он группа).
 * Принимает getWeight для leaf-доменов — это точка кастомизации, в content-aware
 * focus режиме scatter и packed соседи получают разные веса.
 */
function siblingNodeWeight(node: TreeNode, getWeight: (d: Domain) => number): number {
  if (!node.domain) return 0;
  if (node.children && node.children.length > 0) {
    return node.children.reduce((acc, c) => acc + siblingNodeWeight(c, getWeight), 0);
  }
  return getWeight(node.domain);
}

/**
 * Распределяем top-level соседей между двумя регионами L-shape пропорционально
 * площади регионов. Greedy by-weight DESC: пока накопленный вес в right < target,
 * кладём в right; иначе в bottom. Если один из регионов пуст — отдаём всех в другой.
 */
function splitSiblingsByRegionArea(
  siblings: TreeNode[],
  getWeight: (d: Domain) => number,
  rightRegion: Rect,
  bottomRegion: Rect,
): { right: TreeNode[]; bottom: TreeNode[] } {
  const aRight = Math.max(0, rightRegion.w * rightRegion.h);
  const aBottom = Math.max(0, bottomRegion.w * bottomRegion.h);
  const aTotal = aRight + aBottom;

  // Один регион пустой — все в другой.
  if (aTotal <= 0) return { right: [], bottom: [] };
  if (aRight <= 0) return { right: [], bottom: [...siblings] };
  if (aBottom <= 0) return { right: [...siblings], bottom: [] };

  // Сортируем по убыванию веса (стабильно для одинаковых весов — by id).
  const weighted = siblings
    .map((n) => ({ node: n, w: siblingNodeWeight(n, getWeight) }))
    .sort((a, b) => b.w - a.w || a.node.id.localeCompare(b.node.id));

  const wTotal = weighted.reduce((acc, x) => acc + x.w, 0);
  const wRightTarget = wTotal * (aRight / aTotal);

  const right: TreeNode[] = [];
  const bottom: TreeNode[] = [];
  let wRight = 0;
  for (const { node, w } of weighted) {
    if (wRight < wRightTarget) {
      right.push(node);
      wRight += w;
    } else {
      bottom.push(node);
    }
  }

  // Edge case: greedy skew оставил один регион пустым, хотя оба имеют площадь.
  // Балансируем перебрасыванием самой лёгкой плитки — но только если пустой
  // регион действительно "стоит" того, чтобы туда что-то класть.
  //
  // Если пустой регион всё равно занимает <15% от общей площади — не балансируем,
  // чтобы не запихивать одну плитку в маленькую полоску при сильно перекошенных
  // весах (получится непропорционально большая плитка в крошечном регионе и
  // потерянная плотность в основном). Лучше оставить регион пустым.
  const REBALANCE_AREA_THRESHOLD = 0.15;
  if (
    right.length === 0 &&
    bottom.length > 1 &&
    aRight / aTotal >= REBALANCE_AREA_THRESHOLD
  ) {
    // Берём самый лёгкий (последний в bottom — но bottom отсортирован от тяжёлых).
    const idx = bottom.length - 1;
    right.push(bottom.splice(idx, 1)[0]);
  } else if (
    bottom.length === 0 &&
    right.length > 1 &&
    aBottom / aTotal >= REBALANCE_AREA_THRESHOLD
  ) {
    const idx = right.length - 1;
    bottom.push(right.splice(idx, 1)[0]);
  }

  return { right, bottom };
}

/**
 * Запускаем d3-treemap на под-наборе соседей в указанном регионе.
 * Корни poddeрева — domain-узлы (не виртуальный root); если sibling — группа,
 * её дети пакуются внутри её rect (стандартное hierarchical squarify).
 * Записываем итоговые rect-ы в out, со смещением на (region.x, region.y).
 */
function packSiblingsIntoRegion(
  nodes: TreeNode[],
  getWeight: (d: Domain) => number,
  region: Rect,
  out: Map<string, Rect>,
): void {
  if (region.w <= 0 || region.h <= 0 || nodes.length === 0) return;

  const subRoot: TreeNode = { id: '__region__', domain: null, children: nodes };

  const root = hierarchy<TreeNode>(subRoot, (n) => n.children).sum((n) => {
    if (n.domain == null) return 0;
    if (n.children && n.children.length > 0) return 0;
    return getWeight(n.domain);
  });
  root.sort((a, b) => (b.value ?? 0) - (a.value ?? 0));

  // Регион уже учитывает внешние margins (TILE_GAP и GROUP_HEADER_PAD относительно
  // bento) — соседи должны прижиматься к границам региона: paddingOuter=0,
  // includeRootHeader=false. Вложенные группы (sibling-группа с детьми) всё равно
  // получат свой GROUP_HEADER_PAD внутри.
  const positioned = runSquarify(root, region.w, region.h, {
    paddingOuter: 0,
    includeRootHeader: false,
  });
  for (const node of positioned.descendants()) {
    if (!node.data.domain) continue;
    const x = node.x0 + region.x;
    const y = node.y0 + region.y;
    const w = Math.max(0, node.x1 - node.x0);
    const h = Math.max(0, node.y1 - node.y0);
    if (w <= 0 || h <= 0) continue;
    out.set(node.data.domain.id, { x, y, w, h });
  }
}

/**
 * Compute a squarified treemap layout.
 *
 * Returns Map<domainId, Rect> with absolute (x, y, w, h) inside [0..viewport].
 * Только домены, попавшие в layout (top-level + children их parent'ов), включены.
 *
 * Если expandedId !== null — возвращаем единственный rect на весь viewport.
 *
 * Если focusedId !== null И передан focusedNaturalSize — content-aware режим:
 *   - focused получает rect (0,0, clamp(natural, FOCUS_BOUNDS)) — top-left canvas;
 *   - соседи пакуются в L-shape (правая полоса + нижняя полоса под focused),
 *     распределённые между двумя регионами пропорционально их площади:
 *       * rightRegion = (focused.w+GAP, 0, viewport.w-focused.w-GAP, viewport.h)
 *       * bottomRegion = (0, focused.h+GAP, focused.w, viewport.h-focused.h-GAP)
 *     focused исключён из иерархии; каждый регион получает свой d3-treemap;
 *   - результат включает focused.rect, чтобы App мог использовать его для FLIP/transitions.
 *
 * Если focusedId !== null, но focusedNaturalSize не передан (первый кадр перед измерением) —
 * fallback на старую proportional-логику. На следующем кадре (после ResizeObserver) пересчитаем.
 */
export function computeTreemap(
  domains: Domain[],
  view: ViewState,
  viewport: Viewport,
  focusedNaturalSize?: FocusedNaturalSize | null,
): Map<string, Rect> {
  const out = new Map<string, Rect>();

  // Degenerate viewport — no layout possible
  if (viewport.width <= 0 || viewport.height <= 0) return out;

  // Expanded mode: one tile, full viewport
  if (view.expandedId != null) {
    out.set(view.expandedId, { x: 0, y: 0, w: viewport.width, h: viewport.height });
    return out;
  }

  if (domains.length === 0) return out;

  // Content-aware focus mode
  if (view.focusedId != null && focusedNaturalSize != null) {
    const focused = domains.find((d) => d.id === view.focusedId);
    if (focused) {
      const bounds = focusBoundsFor(focused.kind, viewport.height);
      // Hard ceiling: focused tile must leave room for siblings + bento margins.
      // Bento layout convention (matches overview): outer 8px margins on all sides,
      // 32px header gutter on top. Available area = viewport - paddings.
      // Focused.w must leave at least 220px for right siblings column + TILE_GAP
      // between focused/region + outer 8px right margin = 220 + 8 + 8 = 236px reserve.
      const maxWByViewport = Math.max(
        bounds.minW,
        viewport.width - TILE_GAP - 220 - TILE_GAP - TILE_GAP,
      );
      // Focused.h must leave room for top header gutter + bottom margin.
      const maxHByViewport = Math.max(bounds.minH, viewport.height - GROUP_HEADER_PAD - TILE_GAP);

      const focusedW = clamp(
        focusedNaturalSize.width,
        bounds.minW,
        Math.min(bounds.maxW, maxWByViewport),
      );
      const focusedH = clamp(
        focusedNaturalSize.height,
        bounds.minH,
        Math.min(bounds.maxH, maxHByViewport),
      );

      // Focused tile sits at bento (TILE_GAP, GROUP_HEADER_PAD) — same visual
      // grid origin as overview tiles (which get those paddings via d3-treemap).
      const focusedX = TILE_GAP;
      const focusedY = GROUP_HEADER_PAD;
      out.set(focused.id, { x: focusedX, y: focusedY, w: focusedW, h: focusedH });

      // L-shape packing: соседи занимают правую полосу + нижнюю полосу под focused.
      // Регионы уже включают «внешние margins» (TILE_GAP справа/снизу, TILE_GAP
      // слева для bottom, GROUP_HEADER_PAD сверху для right). Внутри регионов
      // d3-treemap работает с paddingOuter=0, поэтому соседи прижимаются к
      // границам региона и совпадают по сетке с focused.
      const rightRegion: Rect = {
        x: focusedX + focusedW + TILE_GAP,
        y: focusedY,
        w: Math.max(0, viewport.width - (focusedX + focusedW + TILE_GAP) - TILE_GAP),
        h: Math.max(0, viewport.height - focusedY - TILE_GAP),
      };
      const bottomRegion: Rect = {
        x: focusedX,
        y: focusedY + focusedH + TILE_GAP,
        w: focusedW,
        h: Math.max(0, viewport.height - (focusedY + focusedH + TILE_GAP) - TILE_GAP),
      };

      // Active context (см. utils/layout.ts):
      //   scatter — children контекста (россыпью, как отдельные плитки);
      //   packed — top-level минус topAncestor focused (свои дети у каждого упакованы внутри).
      // Объединяем в один список «соседей»; каждый сосед — корень своего поддерева
      // (с детьми произвольной глубины внутри его rect через d3-treemap).
      const ac = activeContext(domains, focused.id);
      const siblingsDomains: Domain[] = ac ? [...ac.scatter, ...ac.packed] : [];

      // Scatter siblings: рендерятся как отдельные плитки БЕЗ собственного поддерева
      // (их дети сами становятся scatter, если на них фокус). НО: если scatter-сибл
      // сам является группой с детьми (пример: focus razrabotka → ai-assistants
      // среди scatter), он рендерит mini-cards внутри своей панели — поэтому в
      // treemap-иерархии его дети тоже учитываются для веса/паддинга. Логика
      // совпадает с packed: каждый sibling — корень своего поддерева.
      const siblings: TreeNode[] = siblingsDomains
        .map((d) => buildSubTree(domains, d, null))
        .filter((n): n is TreeNode => n !== null);

      if (siblings.length > 0) {
        // L-shape weight policy: и scatter (дети активного контекста), и packed
        // top-level peers — все «соседи» equal-class в этом режиме, хотим раздавать
        // им сравнимую площадь. Стандартный focusDistance давал scatter дистанцию 2
        // (uncle, 0.7) и packed дистанцию 1 (sibling, 1.5) — packed визуально
        // подавлял scatter (5-6 dev-проектов в ~150px высотой ронялись в compact
        // mode, без чипов/inputs). Equal weight через siblingOfFocused решает это
        // без перекоса в обратную сторону.
        const lshapeWeight = (d: Domain): number =>
          NATURAL_WEIGHT[d.kind].siblingOfFocused;

        const splitSiblings = splitSiblingsByRegionArea(siblings, lshapeWeight, rightRegion, bottomRegion);

        if (splitSiblings.right.length > 0) {
          packSiblingsIntoRegion(splitSiblings.right, lshapeWeight, rightRegion, out);
        }
        if (splitSiblings.bottom.length > 0) {
          packSiblingsIntoRegion(splitSiblings.bottom, lshapeWeight, bottomRegion, out);
        }
      }
      return out;
    }
    // focused id not found — fall through to proportional layout
  }

  // Proportional / overview layout (fallback when focusedNaturalSize unavailable, or no focus)
  const tree = buildTree(domains);

  const root = hierarchy<TreeNode>(tree, (n) => n.children).sum((n) => {
    // Virtual root: no own weight
    if (n.domain == null) return 0;
    // Если у узла есть дети — его собственный вес считаем 0, чтобы вес родителя
    // получился суммой детей (стандартная практика treemap по leaves).
    // Для двухуровневой модели: у parent-домена вес = sum(weight(child) for child),
    // а у leaf — собственный weight.
    if (n.children && n.children.length > 0) return 0;
    return weightFor(n.domain, view, domains);
  });

  // Стабильная сортировка для предсказуемости тестов и порядка плиток.
  root.sort((a, b) => (b.value ?? 0) - (a.value ?? 0));

  // treemap layout mutates the hierarchy in place, augmenting nodes with x0/y0/x1/y1.
  // The d3-hierarchy types model this by returning HierarchyRectangularNode after layout(...).
  const positioned = runSquarify(root, viewport.width, viewport.height);

  // descendants() includes virtual root — пропускаем его и узлы без domain.
  for (const node of positioned.descendants()) {
    if (!node.data.domain) continue;
    const x = node.x0;
    const y = node.y0;
    const w = Math.max(0, node.x1 - node.x0);
    const h = Math.max(0, node.y1 - node.y0);
    if (w <= 0 || h <= 0) continue;
    out.set(node.data.domain.id, { x, y, w, h });
  }

  return out;
}
