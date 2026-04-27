import type { Domain, DomainKind } from '@/types/domain';

export const GLOBAL_ASSISTANT_ID = 'global-assistant';

export type SizeClass = 'compact' | 'standard' | 'wide' | 'hero';

export type VisualClass = 'global' | 'project' | 'group' | 'sketch' | 'infra';

/**
 * Visual treatment class for a domain. Differs from `kind` in that
 * config-only domains (project/group with empty paths) get the 'infra'
 * treatment — they describe infrastructure, not work.
 */
export function getVisualClass(d: Domain): VisualClass {
  if (d.kind === 'sketch') return 'sketch';
  if (d.kind !== 'global' && (!d.paths || d.paths.length === 0)) return 'infra';
  return d.kind;
}

export type WeightProfile = {
  overview: number;
  focusedSelf: number;
  siblingOfFocused: number;
  parentSibling: number;
};

// Tuned so focused tile takes ~50% area and siblings each get ~5-7%
// (vs old 24:1 ratio that made siblings unreadably narrow).
// NOTE: focusedSelf — fallback на 1 кадр, пока ResizeObserver не измерил natural size.
// После измерения focused-плитка получает размер из FOCUS_BOUNDS / measured bbox,
// а neighbours пакуются в оставшейся правой полосе через d3-treemap.
export const NATURAL_WEIGHT: Record<DomainKind, WeightProfile> = {
  global: { overview: 4, focusedSelf: 14, siblingOfFocused: 1.5, parentSibling: 0.7 },
  group: { overview: 4, focusedSelf: 14, siblingOfFocused: 1.5, parentSibling: 0.7 },
  project: { overview: 3, focusedSelf: 12, siblingOfFocused: 1.5, parentSibling: 0.7 },
  sketch: { overview: 1.5, focusedSelf: 0, siblingOfFocused: 1.5, parentSibling: 0.7 },
};

/**
 * Bounds для clamp(naturalSize) focused-плитки (§3.7 «по контенту, не больше»).
 * minH/maxH могут быть функцией от viewport.height — поэтому возвращаем функцию.
 * minW/maxW — абсолютные пиксели, чтобы плитка читалась независимо от ширины canvas.
 */
export type FocusBounds = {
  minW: number;
  maxW: number;
  minH: number;
  maxH: number;
};

export function focusBoundsFor(kind: DomainKind, viewportH: number): FocusBounds {
  switch (kind) {
    case 'global':
      return { minW: 360, maxW: 540, minH: 280, maxH: Math.max(280, viewportH * 0.95) };
    case 'group':
      // minH=240 (как у project): когда дети группы рассыпаются как scatter siblings,
      // в meta-col остаётся только continuity, и старый minH=400 раздувал панель,
      // оставляя ~240px пустоты снизу. content-aware clamp вернёт натуральный размер.
      return { minW: 480, maxW: 900, minH: 240, maxH: Math.max(240, viewportH * 0.9) };
    case 'project':
      return { minW: 480, maxW: 760, minH: 240, maxH: Math.max(240, viewportH * 0.9) };
    case 'sketch':
      // sketch не focusable, но defensive default чтобы ничего не падало
      return { minW: 320, maxW: 600, minH: 240, maxH: Math.max(240, viewportH * 0.8) };
  }
}

export function pickSizeClass(width: number, height: number): SizeClass {
  if (width <= 280 || height <= 240) return 'compact';
  if (width >= 640 && height >= 520) return 'hero';
  if (width >= 460) return 'wide';
  return 'standard';
}

const KIND_PRIORITY: Record<DomainKind, number> = {
  global: 0,
  group: 1,
  project: 2,
  sketch: 3,
};

export function isFocusable(_d: Domain): boolean {
  // Inc 5.5: все верхнеуровневые домены focusable, включая service-sketches
  // (инфополе, коммуникации). Их focused-state переиспользует panel-focused-grid
  // с chat upper-left и sketch-content в meta-col.
  return true;
}

export function topLevelDomains(all: Domain[]): Domain[] {
  return all.filter((d) => d.parent_id == null || d.parent_id === GLOBAL_ASSISTANT_ID);
}

export function childrenOf(all: Domain[], parentId: string): Domain[] {
  return all.filter((d) => d.parent_id === parentId);
}

/**
 * Scope label shown under the chat input — "<parent>/<id>" if domain has a
 * non-global parent, otherwise just "<id>". Single source of truth used by
 * ProjectPanel, GroupPanel, and DomainCanvas.
 */
export function scopeChipFor(d: Domain): string {
  return d.parent_id && d.parent_id !== GLOBAL_ASSISTANT_ID
    ? `${d.parent_id}/${d.id}`
    : d.id;
}

/**
 * Walk parent_id up until we find a top-level domain (parent_id null/global-assistant).
 * Returns `d` itself if already top-level.
 */
export function topAncestorOf(domains: Domain[], d: Domain): Domain {
  let cur: Domain = d;
  const seen = new Set<string>();
  while (
    cur.parent_id != null &&
    cur.parent_id !== GLOBAL_ASSISTANT_ID &&
    !seen.has(cur.id)
  ) {
    seen.add(cur.id);
    const parent = domains.find((x) => x.id === cur.parent_id);
    if (!parent) break;
    cur = parent;
  }
  return cur;
}

/**
 * Active context для focus-state.
 * - focused — сам сфокусированный домен;
 * - ctx — домен, чьи children «рассыпаются» как scatter siblings:
 *     если у focused есть дети → ctx = focused;
 *     иначе → ctx = parent(focused), либо null (focused top-level без детей).
 * - scatter — children(ctx) минус focused (Domain[]); рендерятся как отдельные плитки.
 * - topAncestor — самый верхний предок focused (для исключения из packed).
 * - packed — top-level домены минус topAncestor (или минус ctx если ctx top-level);
 *   рендерятся как отдельные плитки, со своими детьми ВНУТРИ панели (mini-cards).
 */
export interface ActiveContext {
  focused: Domain;
  ctx: Domain | null;
  scatter: Domain[];
  packed: Domain[];
  topAncestor: Domain;
}

export function activeContext(
  domains: Domain[],
  focusedId: string | null,
): ActiveContext | null {
  if (focusedId === null) return null;
  const focused = domains.find((d) => d.id === focusedId);
  if (!focused) return null;

  const focusedKids = childrenOf(domains, focused.id);
  let ctx: Domain | null;
  if (focusedKids.length > 0) {
    ctx = focused;
  } else if (focused.parent_id && focused.parent_id !== GLOBAL_ASSISTANT_ID) {
    ctx = domains.find((d) => d.id === focused.parent_id) ?? null;
  } else {
    ctx = null;
  }

  const top = topAncestorOf(domains, focused);

  const scatter = ctx
    ? childrenOf(domains, ctx.id).filter((c) => c.id !== focused.id)
    : [];

  const packed = topLevelDomains(domains).filter((d) => d.id !== top.id);

  return { focused, ctx, scatter, packed, topAncestor: top };
}

export function renderOrder(domains: Domain[], focusedId: string | null): Domain[] {
  if (focusedId === null) return topLevelDomains(domains);
  const ac = activeContext(domains, focusedId);
  if (!ac) return topLevelDomains(domains);

  // Стабильная сортировка scatter и packed по (kind priority, order).
  const sortBy = (a: Domain, b: Domain) =>
    KIND_PRIORITY[a.kind] - KIND_PRIORITY[b.kind] ||
    (a.order ?? 0) - (b.order ?? 0) ||
    a.id.localeCompare(b.id);

  const scatter = [...ac.scatter].sort(sortBy);
  const packed = [...ac.packed].sort(sortBy);
  // focused сначала (для FLIP/render-order), потом scatter (дети — ближе по смыслу),
  // потом packed (далёкие top-level).
  return [ac.focused, ...scatter, ...packed];
}
