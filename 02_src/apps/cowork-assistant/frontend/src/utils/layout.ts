import type { Domain, DomainKind } from '@/types/domain';

export type Span = { cols: number; rows: number };
export type Layout = Record<string, Span>;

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

export const NATURAL_WEIGHT: Record<DomainKind, WeightProfile> = {
  global: { overview: 4, focusedSelf: 24, siblingOfFocused: 1, parentSibling: 0.5 },
  group: { overview: 4, focusedSelf: 24, siblingOfFocused: 1, parentSibling: 0.5 },
  project: { overview: 3, focusedSelf: 18, siblingOfFocused: 1, parentSibling: 0.5 },
  sketch: { overview: 1.5, focusedSelf: 0, siblingOfFocused: 1, parentSibling: 0.5 },
};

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

export function isFocusable(d: Domain): boolean {
  return d.kind !== 'sketch';
}

export function topLevelDomains(all: Domain[]): Domain[] {
  return all.filter((d) => d.parent_id == null || d.parent_id === 'global-assistant');
}

export function childrenOf(all: Domain[], parentId: string): Domain[] {
  return all.filter((d) => d.parent_id === parentId);
}

// Legacy span-based layouts — used by current App.tsx until Block 4 replaces with treemap.
export function overviewLayout(domains: Domain[]): Layout {
  const out: Layout = {};
  let projectsWide = 0;
  for (const d of topLevelDomains(domains)) {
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

const SLOTS_FOCUS_LEGACY: Span[] = [
  { cols: 4, rows: 3 },
  { cols: 4, rows: 2 },
  { cols: 2, rows: 2 },
  { cols: 2, rows: 2 },
  { cols: 3, rows: 2 },
  { cols: 3, rows: 2 },
  { cols: 3, rows: 2 },
  { cols: 3, rows: 2 },
];

export function focusLayout(domains: Domain[], focusedId: string): Layout {
  const focused = domains.find((d) => d.id === focusedId);
  if (!focused) return {};
  const out: Layout = { [focusedId]: { cols: 8, rows: 7 } };
  const others = [...topLevelDomains(domains).filter((d) => d.id !== focusedId)].sort(
    (a, b) =>
      KIND_PRIORITY[a.kind] - KIND_PRIORITY[b.kind] ||
      (a.order ?? 0) - (b.order ?? 0),
  );
  for (let i = 0; i < others.length && i < SLOTS_FOCUS_LEGACY.length; i++) {
    out[others[i].id] = SLOTS_FOCUS_LEGACY[i];
  }
  return out;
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
