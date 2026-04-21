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
  { cols: 4, rows: 3 }, // top-right
  { cols: 4, rows: 2 }, // mid-right
  { cols: 2, rows: 2 }, // narrow-1
  { cols: 2, rows: 2 }, // narrow-2
  { cols: 3, rows: 2 }, // bottom-1
  { cols: 3, rows: 2 }, // bottom-2
  { cols: 3, rows: 2 }, // bottom-3
  { cols: 3, rows: 2 }, // bottom-4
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
    (a, b) =>
      KIND_PRIORITY[a.kind] - KIND_PRIORITY[b.kind] ||
      domains.indexOf(a) - domains.indexOf(b),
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
    (a, b) =>
      KIND_PRIORITY[a.kind] - KIND_PRIORITY[b.kind] ||
      domains.indexOf(a) - domains.indexOf(b),
  );
  return [focused, ...others];
}
