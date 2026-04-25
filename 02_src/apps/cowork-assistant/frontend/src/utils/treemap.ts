import {
  hierarchy,
  treemap,
  treemapSquarify,
  type HierarchyRectangularNode,
} from 'd3-hierarchy';
import type { Domain } from '@/types/domain';
import {
  NATURAL_WEIGHT,
  topLevelDomains,
  childrenOf,
  focusBoundsFor,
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
 * Build a hierarchy: virtual root → top-level domains → их children (по parent_id).
 * Дальше произвольной глубины не идём — текущая модель домена двухуровневая.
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
    children: top.map((d) => {
      const kids = childrenOf(domains, d.id).filter((k) => k.id !== excludeId);
      const node: TreeNode = { id: d.id, domain: d };
      if (kids.length > 0) {
        node.children = kids.map((k) => ({ id: k.id, domain: k }));
      }
      return node;
    }),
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
 * Compute a squarified treemap layout.
 *
 * Returns Map<domainId, Rect> with absolute (x, y, w, h) inside [0..viewport].
 * Только домены, попавшие в layout (top-level + children их parent'ов), включены.
 *
 * Если expandedId !== null — возвращаем единственный rect на весь viewport.
 *
 * Если focusedId !== null И передан focusedNaturalSize — content-aware режим:
 *   - focused получает rect (0,0, clamp(natural, FOCUS_BOUNDS)) — top-left canvas;
 *   - соседи пакуются в правую полосу `(focused.w+GAP, 0, viewport.w-focused.w-GAP, viewport.h)`
 *     через d3-treemap (focused исключён из иерархии);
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
      // Hard ceiling: focused tile must leave enough room for at least one neighbour column.
      const maxWByViewport = Math.max(bounds.minW, viewport.width - 220 - TILE_GAP);
      const maxHByViewport = Math.max(bounds.minH, viewport.height);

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

      out.set(focused.id, { x: 0, y: 0, w: focusedW, h: focusedH });

      // Pack neighbours into the right strip.
      // Strip starts at focusedW + TILE_GAP, fills full height.
      const stripX = focusedW + TILE_GAP;
      const stripY = 0;
      const stripW = Math.max(0, viewport.width - stripX);
      const stripH = viewport.height;

      if (stripW > 0 && stripH > 0) {
        const tree = buildTree(domains, focused.id);
        const hasNeighbours = (tree.children?.length ?? 0) > 0;
        if (hasNeighbours) {
          const root = hierarchy<TreeNode>(tree, (n) => n.children).sum((n) => {
            if (n.domain == null) return 0;
            if (n.children && n.children.length > 0) return 0;
            return weightFor(n.domain, view, domains);
          });
          root.sort((a, b) => (b.value ?? 0) - (a.value ?? 0));

          const layout = treemap<TreeNode>()
            .size([stripW, stripH])
            .paddingOuter(TILE_GAP)
            .paddingInner(TILE_GAP)
            .paddingTop((node) => ((node.children?.length ?? 0) > 0 ? GROUP_HEADER_PAD : 0))
            .tile(treemapSquarify)
            .round(true);

          const positioned = layout(root) as HierarchyRectangularNode<TreeNode>;
          for (const node of positioned.descendants()) {
            if (!node.data.domain) continue;
            const x = node.x0 + stripX;
            const y = node.y0 + stripY;
            const w = Math.max(0, node.x1 - node.x0);
            const h = Math.max(0, node.y1 - node.y0);
            if (w <= 0 || h <= 0) continue;
            out.set(node.data.domain.id, { x, y, w, h });
          }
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

  const layout = treemap<TreeNode>()
    .size([viewport.width, viewport.height])
    .paddingOuter(TILE_GAP)
    .paddingInner(TILE_GAP)
    .paddingTop((node) => ((node.children?.length ?? 0) > 0 ? GROUP_HEADER_PAD : 0))
    .tile(treemapSquarify)
    .round(true);

  // treemap layout mutates the hierarchy in place, augmenting nodes with x0/y0/x1/y1.
  // The d3-hierarchy types model this by returning HierarchyRectangularNode after layout(...).
  const positioned = layout(root) as HierarchyRectangularNode<TreeNode>;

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
