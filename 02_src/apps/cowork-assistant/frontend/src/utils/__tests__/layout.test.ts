import { describe, it, expect } from 'vitest';
import {
  pickSizeClass,
  topLevelDomains,
  childrenOf,
  NATURAL_WEIGHT,
  getVisualClass,
  activeContext,
  topAncestorOf,
  renderOrder,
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

describe('topAncestorOf', () => {
  it('returns the domain itself if already top-level', () => {
    const ds = [
      makeDomain({ id: 'top', kind: 'group', name: 'Top', parent_id: null }),
    ];
    expect(topAncestorOf(ds, ds[0]).id).toBe('top');
  });

  it('walks parent_id up to top-level (depth 3)', () => {
    const ds: Domain[] = [
      makeDomain({ id: 'razrabotka', kind: 'group', name: 'R', parent_id: null }),
      makeDomain({ id: 'ai-assistants', kind: 'group', name: 'AIA', parent_id: 'razrabotka' }),
      makeDomain({ id: 'cowork', kind: 'project', name: 'C', parent_id: 'ai-assistants' }),
    ];
    const cowork = ds[2];
    expect(topAncestorOf(ds, cowork).id).toBe('razrabotka');
  });

  it('treats parent_id="global-assistant" as top-level (no further walk)', () => {
    const ds: Domain[] = [
      makeDomain({ id: 'gp', kind: 'project', name: 'GP', parent_id: 'global-assistant' }),
    ];
    expect(topAncestorOf(ds, ds[0]).id).toBe('gp');
  });
});

describe('activeContext', () => {
  function razrabotkaDS(): Domain[] {
    return [
      makeDomain({ id: 'global-assistant', kind: 'global', name: 'G', parent_id: null }),
      makeDomain({ id: 'razrabotka', kind: 'group', name: 'R', parent_id: null }),
      makeDomain({ id: 'ai-assistants', kind: 'group', name: 'AIA', parent_id: 'razrabotka' }),
      makeDomain({ id: 'cowork', kind: 'project', name: 'C', parent_id: 'ai-assistants' }),
      makeDomain({ id: 'search', kind: 'project', name: 'S', parent_id: 'ai-assistants' }),
      makeDomain({ id: 'economic', kind: 'project', name: 'E', parent_id: 'razrabotka' }),
      makeDomain({ id: 'infopole', kind: 'sketch', name: 'I', parent_id: null }),
    ];
  }

  it('returns null when focusedId is null', () => {
    const ds = razrabotkaDS();
    expect(activeContext(ds, null)).toBeNull();
  });

  it('focus razrabotka (group with kids): ctx=razrabotka, scatter=2 children, packed excludes razrabotka', () => {
    const ds = razrabotkaDS();
    const ac = activeContext(ds, 'razrabotka')!;
    expect(ac.ctx?.id).toBe('razrabotka');
    expect(ac.scatter.map((d) => d.id).sort()).toEqual(['ai-assistants', 'economic']);
    expect(ac.topAncestor.id).toBe('razrabotka');
    expect(ac.packed.map((d) => d.id).sort()).toEqual(['global-assistant', 'infopole']);
  });

  it('focus cowork (grandchild): ctx=ai-assistants (parent), scatter=siblings under ai-assistants, packed excludes razrabotka', () => {
    const ds = razrabotkaDS();
    const ac = activeContext(ds, 'cowork')!;
    expect(ac.ctx?.id).toBe('ai-assistants');
    expect(ac.scatter.map((d) => d.id).sort()).toEqual(['search']);
    expect(ac.topAncestor.id).toBe('razrabotka');
    expect(ac.packed.map((d) => d.id).sort()).toEqual(['global-assistant', 'infopole']);
  });

  it('focus ai-assistants (group with kids): ctx=ai-assistants, scatter=its children', () => {
    const ds = razrabotkaDS();
    const ac = activeContext(ds, 'ai-assistants')!;
    expect(ac.ctx?.id).toBe('ai-assistants');
    expect(ac.scatter.map((d) => d.id).sort()).toEqual(['cowork', 'search']);
    expect(ac.topAncestor.id).toBe('razrabotka');
    expect(ac.packed.map((d) => d.id).sort()).toEqual(['global-assistant', 'infopole']);
  });

  it('focus infopole (top-level no kids): ctx=null, scatter=[], packed=top minus infopole', () => {
    const ds = razrabotkaDS();
    const ac = activeContext(ds, 'infopole')!;
    expect(ac.ctx).toBeNull();
    expect(ac.scatter).toEqual([]);
    expect(ac.topAncestor.id).toBe('infopole');
    expect(ac.packed.map((d) => d.id).sort()).toEqual(['global-assistant', 'razrabotka']);
  });

  it('focus economic (project under razrabotka, no kids): ctx=razrabotka, scatter=razrabotka other children', () => {
    const ds = razrabotkaDS();
    const ac = activeContext(ds, 'economic')!;
    expect(ac.ctx?.id).toBe('razrabotka');
    expect(ac.scatter.map((d) => d.id).sort()).toEqual(['ai-assistants']);
    expect(ac.topAncestor.id).toBe('razrabotka');
  });
});

describe('renderOrder', () => {
  it('overview returns top-level domains in fixture order', () => {
    const ds: Domain[] = [
      makeDomain({ id: 'a', kind: 'global', name: 'A', parent_id: null, order: 10 }),
      makeDomain({ id: 'b', kind: 'project', name: 'B', parent_id: null, order: 20 }),
      makeDomain({ id: 'child', kind: 'project', name: 'C', parent_id: 'b' }),
    ];
    expect(renderOrder(ds, null).map((d) => d.id)).toEqual(['a', 'b']);
  });

  it('focused-with-children: order is [focused, ...scatter, ...packed]', () => {
    const ds: Domain[] = [
      makeDomain({ id: 'top1', kind: 'global', name: 'G', parent_id: null, order: 10 }),
      makeDomain({ id: 'top2', kind: 'group', name: 'Grp', parent_id: null, order: 20 }),
      makeDomain({ id: 'kid1', kind: 'project', name: 'K1', parent_id: 'top2', order: 10 }),
      makeDomain({ id: 'kid2', kind: 'project', name: 'K2', parent_id: 'top2', order: 20 }),
      makeDomain({ id: 'top3', kind: 'project', name: 'P', parent_id: null, order: 30 }),
    ];
    const ids = renderOrder(ds, 'top2').map((d) => d.id);
    expect(ids[0]).toBe('top2');
    // scatter + packed — оба содержат корректные элементы
    expect(ids).toContain('kid1');
    expect(ids).toContain('kid2');
    expect(ids).toContain('top1');
    expect(ids).toContain('top3');
    // top2 НЕ должен повторяться в packed (он сам — topAncestor)
    expect(ids.filter((id) => id === 'top2').length).toBe(1);
  });

  it('focused-grandchild: order excludes parent-chain (parent and topAncestor not in packed/scatter)', () => {
    const ds: Domain[] = [
      makeDomain({ id: 'razrabotka', kind: 'group', name: 'R', parent_id: null, order: 10 }),
      makeDomain({ id: 'aia', kind: 'group', name: 'AIA', parent_id: 'razrabotka', order: 10 }),
      makeDomain({ id: 'cowork', kind: 'project', name: 'C', parent_id: 'aia', order: 10 }),
      makeDomain({ id: 'search', kind: 'project', name: 'S', parent_id: 'aia', order: 20 }),
      makeDomain({ id: 'infopole', kind: 'sketch', name: 'I', parent_id: null, order: 30 }),
    ];
    const ids = renderOrder(ds, 'cowork').map((d) => d.id);
    expect(ids[0]).toBe('cowork');
    expect(ids).toContain('search'); // sibling under aia (scatter)
    expect(ids).toContain('infopole'); // packed top-level
    expect(ids).not.toContain('razrabotka'); // top-ancestor of focused
    expect(ids).not.toContain('aia'); // parent (ctx, не сам в плитках)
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
