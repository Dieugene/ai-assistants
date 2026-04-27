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
      return { minW: 480, maxW: 900, minH: 400, maxH: Math.max(400, viewportH * 0.9) };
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

export function renderOrder(domains: Domain[], focusedId: string | null): Domain[] {
  const top = topLevelDomains(domains);
  if (focusedId === null) return top;
  const focused = top.find((d) => d.id === focusedId);
  if (!focused) return top;
  const others = [...top.filter((d) => d.id !== focusedId)].sort(
    (a, b) =>
      KIND_PRIORITY[a.kind] - KIND_PRIORITY[b.kind] ||
      (a.order ?? 0) - (b.order ?? 0),
  );
  return [focused, ...others];
}
