import { describe, it, expect } from 'vitest';
import {
  pickSizeClass,
  topLevelDomains,
  childrenOf,
  NATURAL_WEIGHT,
  getVisualClass,
} from '@/utils/layout';
import type { Domain } from '@/types/domain';

function makeDomain(partial: Partial<Domain> & { id: string; kind: Domain['kind']; name: string }): Domain {
  return {
    continuity: '',
    paths: [],
    deploys: [],
    sessions: [],
    stale: false,
    children: [],
    items: [],
    ...partial,
  };
}

describe('pickSizeClass', () => {
  it('returns compact for tiny dimensions', () => {
    expect(pickSizeClass(220, 220)).toBe('compact');
    expect(pickSizeClass(100, 600)).toBe('compact');
    expect(pickSizeClass(600, 200)).toBe('compact');
  });

  it('returns standard for mid-range dimensions', () => {
    expect(pickSizeClass(360, 360)).toBe('standard');
    expect(pickSizeClass(450, 380)).toBe('standard');
  });

  it('returns wide for wide-but-not-hero dimensions', () => {
    expect(pickSizeClass(560, 360)).toBe('wide');
    expect(pickSizeClass(700, 480)).toBe('wide');
  });

  it('returns hero for big dimensions in both axes', () => {
    expect(pickSizeClass(700, 700)).toBe('hero');
    expect(pickSizeClass(1200, 800)).toBe('hero');
  });
});

describe('NATURAL_WEIGHT', () => {
  it('focused project weight strictly greater than sibling', () => {
    expect(NATURAL_WEIGHT.project.focusedSelf).toBeGreaterThan(NATURAL_WEIGHT.project.siblingOfFocused);
  });

  it('global has equal-or-greater overview weight than project', () => {
    expect(NATURAL_WEIGHT.global.overview).toBeGreaterThanOrEqual(NATURAL_WEIGHT.project.overview);
  });

  it('sketch has lowest overview weight', () => {
    const sketchW = NATURAL_WEIGHT.sketch.overview;
    expect(sketchW).toBeLessThan(NATURAL_WEIGHT.project.overview);
    expect(sketchW).toBeLessThan(NATURAL_WEIGHT.group.overview);
    expect(sketchW).toBeLessThan(NATURAL_WEIGHT.global.overview);
  });

  it('parent-sibling weight strictly less than sibling-of-focused', () => {
    for (const kind of ['global', 'group', 'project'] as const) {
      expect(NATURAL_WEIGHT[kind].parentSibling).toBeLessThan(NATURAL_WEIGHT[kind].siblingOfFocused);
    }
  });
});

describe('topLevelDomains', () => {
  it('keeps domains with parent_id null', () => {
    const ds = [
      makeDomain({ id: 'a', kind: 'project', name: 'A', parent_id: null }),
      makeDomain({ id: 'b', kind: 'project', name: 'B' }), // parent_id absent → undefined
    ];
    expect(topLevelDomains(ds).map((d) => d.id)).toEqual(['a', 'b']);
  });

  it('filters out child domains by parent_id', () => {
    const ds = [
      makeDomain({ id: 'top', kind: 'group', name: 'Top', parent_id: null }),
      makeDomain({ id: 'child', kind: 'project', name: 'C', parent_id: 'top' }),
    ];
    const result = topLevelDomains(ds);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('top');
  });

  it('keeps domains with parent_id === "global-assistant" as top-level', () => {
    const ds = [
      makeDomain({ id: 'gp', kind: 'project', name: 'GP', parent_id: 'global-assistant' }),
    ];
    expect(topLevelDomains(ds)).toHaveLength(1);
  });

  it('mixed scenario: 3 top + 2 children', () => {
    const ds = [
      makeDomain({ id: 'top1', kind: 'global', name: 'G', parent_id: null }),
      makeDomain({ id: 'top2', kind: 'group', name: 'Grp' }),
      makeDomain({ id: 'top3', kind: 'project', name: 'P', parent_id: 'global-assistant' }),
      makeDomain({ id: 'c1', kind: 'project', name: 'C1', parent_id: 'top2' }),
      makeDomain({ id: 'c2', kind: 'project', name: 'C2', parent_id: 'top2' }),
    ];
    expect(topLevelDomains(ds)).toHaveLength(3);
  });
});

describe('childrenOf', () => {
  it('returns domains with matching parent_id', () => {
    const ds = [
      makeDomain({ id: 'top', kind: 'group', name: 'Top' }),
      makeDomain({ id: 'a', kind: 'project', name: 'A', parent_id: 'top' }),
      makeDomain({ id: 'b', kind: 'project', name: 'B', parent_id: 'top' }),
      makeDomain({ id: 'c', kind: 'project', name: 'C', parent_id: 'other' }),
    ];
    const result = childrenOf(ds, 'top');
    expect(result.map((d) => d.id)).toEqual(['a', 'b']);
  });

  it('returns empty array when no children', () => {
    const ds = [makeDomain({ id: 'lonely', kind: 'project', name: 'L' })];
    expect(childrenOf(ds, 'lonely')).toEqual([]);
  });
});

describe('getVisualClass', () => {
  it('sketch domain → sketch', () => {
    const d = makeDomain({ id: 's', kind: 'sketch', name: 'Инфополе' });
    expect(getVisualClass(d)).toBe('sketch');
  });

  it('sketch domain with paths still → sketch (sketch wins)', () => {
    const d = makeDomain({
      id: 's',
      kind: 'sketch',
      name: 'Sketch',
      paths: [{ label: 'p', path: '/x', kind: 'code' }],
    });
    expect(getVisualClass(d)).toBe('sketch');
  });

  it('project with empty paths → infra', () => {
    const d = makeDomain({ id: 'p', kind: 'project', name: 'P', paths: [] });
    expect(getVisualClass(d)).toBe('infra');
  });

  it('project with paths → project', () => {
    const d = makeDomain({
      id: 'p',
      kind: 'project',
      name: 'P',
      paths: [{ label: 'src', path: '/srv', kind: 'code' }],
    });
    expect(getVisualClass(d)).toBe('project');
  });

  it('group with empty paths → infra', () => {
    const d = makeDomain({ id: 'g', kind: 'group', name: 'G', paths: [] });
    expect(getVisualClass(d)).toBe('infra');
  });

  it('group with paths → group', () => {
    const d = makeDomain({
      id: 'g',
      kind: 'group',
      name: 'G',
      paths: [{ label: 'docs', path: '/d', kind: 'docs' }],
    });
    expect(getVisualClass(d)).toBe('group');
  });

  it('global always → global (regardless of paths)', () => {
    const dEmpty = makeDomain({ id: 'gl', kind: 'global', name: 'GL', paths: [] });
    const dWith = makeDomain({
      id: 'gl2',
      kind: 'global',
      name: 'GL',
      paths: [{ label: 'src', path: '/x', kind: 'code' }],
    });
    expect(getVisualClass(dEmpty)).toBe('global');
    expect(getVisualClass(dWith)).toBe('global');
  });
});
