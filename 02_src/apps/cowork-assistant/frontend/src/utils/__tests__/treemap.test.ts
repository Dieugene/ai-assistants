import { describe, it, expect } from 'vitest';
import { computeTreemap, focusDistance, weightFor } from '@/utils/treemap';
import { NATURAL_WEIGHT } from '@/utils/layout';
import type { Domain } from '@/types/domain';

function makeDomain(
  partial: Partial<Domain> & { id: string; kind: Domain['kind']; name: string },
): Domain {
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

const VIEWPORT = { width: 1200, height: 800 };

function flatProjects(): Domain[] {
  return [
    makeDomain({ id: 'p1', kind: 'project', name: 'P1', parent_id: null }),
    makeDomain({ id: 'p2', kind: 'project', name: 'P2', parent_id: null }),
    makeDomain({ id: 'p3', kind: 'project', name: 'P3', parent_id: null }),
    makeDomain({ id: 'p4', kind: 'project', name: 'P4', parent_id: null }),
  ];
}

function withGroupChildren(): Domain[] {
  return [
    makeDomain({ id: 'global-assistant', kind: 'global', name: 'Global', parent_id: null }),
    makeDomain({ id: 'ai-assistants', kind: 'group', name: 'AI Assistants', parent_id: null }),
    makeDomain({ id: 'cowork-assistant', kind: 'project', name: 'Cowork', parent_id: 'ai-assistants' }),
    makeDomain({ id: 'okr-assistant', kind: 'project', name: 'OKR', parent_id: 'ai-assistants' }),
    makeDomain({ id: 'search-assistant', kind: 'project', name: 'Search', parent_id: 'ai-assistants' }),
    makeDomain({ id: 'economic-magazine', kind: 'project', name: 'Economic', parent_id: null }),
    makeDomain({ id: 'standalone', kind: 'project', name: 'Standalone', parent_id: null }),
  ];
}

describe('computeTreemap — overview', () => {
  it('returns rects covering most of the viewport area (modulo paddings)', () => {
    const ds = flatProjects();
    const layout = computeTreemap(ds, { focusedId: null, expandedId: null }, VIEWPORT);
    expect(layout.size).toBe(4);
    let totalArea = 0;
    for (const r of layout.values()) {
      expect(r.w).toBeGreaterThan(0);
      expect(r.h).toBeGreaterThan(0);
      totalArea += r.w * r.h;
    }
    const viewportArea = VIEWPORT.width * VIEWPORT.height;
    // After paddingOuter(8) + paddingInner(8), at least ~60% of area should be filled
    expect(totalArea).toBeGreaterThan(viewportArea * 0.6);
    expect(totalArea).toBeLessThanOrEqual(viewportArea);
  });

  it('all rects fit inside viewport bounds', () => {
    const ds = flatProjects();
    const layout = computeTreemap(ds, { focusedId: null, expandedId: null }, VIEWPORT);
    for (const r of layout.values()) {
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.y).toBeGreaterThanOrEqual(0);
      expect(r.x + r.w).toBeLessThanOrEqual(VIEWPORT.width + 0.5);
      expect(r.y + r.h).toBeLessThanOrEqual(VIEWPORT.height + 0.5);
    }
  });
});

describe('computeTreemap — focused', () => {
  it('focused tile area > sibling tile area for same kind', () => {
    const ds = flatProjects();
    const layout = computeTreemap(
      ds,
      { focusedId: 'p1', expandedId: null },
      VIEWPORT,
    );
    const focused = layout.get('p1')!;
    const sibling = layout.get('p2')!;
    expect(focused).toBeDefined();
    expect(sibling).toBeDefined();
    const focusedArea = focused.w * focused.h;
    const siblingArea = sibling.w * sibling.h;
    expect(focusedArea).toBeGreaterThan(siblingArea);
  });

  it('focusing on a child of "ai-assistants": parent group rect bigger than other top-level project rect', () => {
    const ds = withGroupChildren();
    const layout = computeTreemap(
      ds,
      { focusedId: 'cowork-assistant', expandedId: null },
      VIEWPORT,
    );
    const groupRect = layout.get('ai-assistants')!;
    const otherTopRect = layout.get('economic-magazine')!;
    expect(groupRect).toBeDefined();
    expect(otherTopRect).toBeDefined();
    const groupArea = groupRect.w * groupRect.h;
    const otherArea = otherTopRect.w * otherTopRect.h;
    expect(groupArea).toBeGreaterThan(otherArea);
  });
});

describe('computeTreemap — content-aware focus', () => {
  it('focused tile uses measured natural size (clamped by FOCUS_BOUNDS)', () => {
    const ds = flatProjects();
    const naturalSize = { width: 600, height: 420 };
    const layout = computeTreemap(
      ds,
      { focusedId: 'p1', expandedId: null },
      VIEWPORT,
      naturalSize,
    );
    const focused = layout.get('p1')!;
    expect(focused).toBeDefined();
    // 600 is in [480, 760] for project; 420 is in [360, 720] (0.9 * 800) for project.
    // Focused tile sits at bento (TILE_GAP=8, GROUP_HEADER_PAD=32) — same grid as overview.
    expect(focused.x).toBe(8);
    expect(focused.y).toBe(32);
    expect(focused.w).toBe(600);
    expect(focused.h).toBe(420);
  });

  it('focused tile clamped to maxW when natural size too large', () => {
    const ds = flatProjects();
    // Project maxW = 760
    const naturalSize = { width: 9999, height: 9999 };
    const layout = computeTreemap(
      ds,
      { focusedId: 'p1', expandedId: null },
      VIEWPORT,
      naturalSize,
    );
    const focused = layout.get('p1')!;
    expect(focused.w).toBeLessThanOrEqual(760);
    expect(focused.h).toBeLessThanOrEqual(VIEWPORT.height * 0.9);
  });

  it('focused tile clamped to minW when natural size too small', () => {
    const ds = flatProjects();
    const naturalSize = { width: 100, height: 50 };
    const layout = computeTreemap(
      ds,
      { focusedId: 'p1', expandedId: null },
      VIEWPORT,
      naturalSize,
    );
    const focused = layout.get('p1')!;
    expect(focused.w).toBe(480); // project minW
    expect(focused.h).toBe(240); // project minH
  });

  it('siblings packed into L-shape beside and below focused without overlapping it', () => {
    const ds = flatProjects();
    const naturalSize = { width: 600, height: 400 };
    const layout = computeTreemap(
      ds,
      { focusedId: 'p1', expandedId: null },
      VIEWPORT,
      naturalSize,
    );
    const focused = layout.get('p1')!;
    // Каждый сосед должен лежать либо в правом регионе (x ≥ focused.x+focused.w),
    // либо в нижнем регионе (y ≥ focused.y+focused.h, x+w ≤ focused.x+focused.w).
    // Никаких пересечений с focused-rect.
    const fxRight = focused.x + focused.w;
    const fyBottom = focused.y + focused.h;
    for (const id of ['p2', 'p3', 'p4']) {
      const r = layout.get(id);
      expect(r).toBeDefined();
      expect(r!.w).toBeGreaterThan(0);
      expect(r!.h).toBeGreaterThan(0);
      expect(r!.x).toBeGreaterThanOrEqual(0);
      expect(r!.y).toBeGreaterThanOrEqual(0);
      expect(r!.x + r!.w).toBeLessThanOrEqual(VIEWPORT.width + 0.5);
      expect(r!.y + r!.h).toBeLessThanOrEqual(VIEWPORT.height + 0.5);
      const inRightRegion = r!.x >= fxRight;
      const inBottomRegion = r!.y >= fyBottom && r!.x + r!.w <= fxRight + 0.5;
      expect(inRightRegion || inBottomRegion).toBe(true);
    }
  });

  it('L-shape: greedy area-proportional split places exactly 2 siblings in right region and 1 in bottom', () => {
    // VIEWPORT 1200×800, focused at (8,32) 600×400 →
    //   right region: (616, 32, 576, 760), area ≈ 437,760 (~67.5%)
    //   bottom region: (8, 440, 600, 352), area ≈ 211,200 (~32.5%)
    //   wRightTarget = 4.5 * 0.675 ≈ 3.035.
    // Все 3 соседа — projects-siblings одинакового веса 1.5 (NATURAL_WEIGHT.project.siblingOfFocused).
    // Greedy by-id: p2 (1.5)→right, p3 (3.0)→right, p4 (3.0<3.035)→right.
    // После greedy: right=[p2,p3,p4], bottom=[]. Bottom share 32.5% ≥ 15% threshold →
    // rebalance: lightest from right (p4) переезжает в bottom.
    // Итого: right=[p2,p3] (length 2), bottom=[p4] (length 1).
    const ds = flatProjects();
    const naturalSize = { width: 600, height: 400 };
    const layout = computeTreemap(
      ds,
      { focusedId: 'p1', expandedId: null },
      VIEWPORT,
      naturalSize,
    );
    const focused = layout.get('p1')!;
    const fxRight = focused.x + focused.w;
    const fyBottom = focused.y + focused.h;
    const sibs = ['p2', 'p3', 'p4'].map((id) => layout.get(id)!);
    const inBottom = sibs.filter((r) => r.y >= fyBottom && r.x + r.w <= fxRight + 0.5);
    const inRight = sibs.filter((r) => r.x >= fxRight);
    expect(inRight.length).toBe(2);
    expect(inBottom.length).toBe(1);
  });

  it('focused area is independent of viewport when natural size fits bounds', () => {
    // Same focused tile in two viewports → same area (proves «по контенту, не больше»).
    const ds = flatProjects();
    const naturalSize = { width: 550, height: 380 };
    const a = computeTreemap(ds, { focusedId: 'p1', expandedId: null }, { width: 1200, height: 800 }, naturalSize);
    const b = computeTreemap(ds, { focusedId: 'p1', expandedId: null }, { width: 1800, height: 1000 }, naturalSize);
    expect(a.get('p1')!.w).toBe(b.get('p1')!.w);
    expect(a.get('p1')!.h).toBe(b.get('p1')!.h);
  });

  it('global kind uses its own bounds (narrower than project)', () => {
    const ds: Domain[] = [
      makeDomain({ id: 'global-assistant', kind: 'global', name: 'Global', parent_id: null }),
      makeDomain({ id: 'p1', kind: 'project', name: 'P1', parent_id: null }),
    ];
    // Natural width 800 — exceeds global maxW (540), should clamp.
    const layout = computeTreemap(
      ds,
      { focusedId: 'global-assistant', expandedId: null },
      VIEWPORT,
      { width: 800, height: 600 },
    );
    const focused = layout.get('global-assistant')!;
    expect(focused.w).toBe(540); // global maxW
  });

  it('group kind uses wider bounds than project', () => {
    const ds = withGroupChildren();
    const layout = computeTreemap(
      ds,
      { focusedId: 'ai-assistants', expandedId: null },
      VIEWPORT,
      { width: 850, height: 500 },
    );
    const focused = layout.get('ai-assistants')!;
    expect(focused.w).toBe(850); // within [480, 900]
  });

  it('falls back to proportional layout when focusedNaturalSize is null/undefined', () => {
    // Pre-measurement frame: behaviour identical to old proportional logic.
    const ds = flatProjects();
    const layoutA = computeTreemap(ds, { focusedId: 'p1', expandedId: null }, VIEWPORT);
    const layoutB = computeTreemap(ds, { focusedId: 'p1', expandedId: null }, VIEWPORT, null);
    for (const id of ['p1', 'p2', 'p3', 'p4']) {
      expect(layoutA.get(id)).toEqual(layoutB.get(id));
    }
  });

  it('does not crash when focused id not found (with naturalSize) — falls back to proportional', () => {
    const ds = flatProjects();
    const layout = computeTreemap(
      ds,
      { focusedId: 'nope', expandedId: null },
      VIEWPORT,
      { width: 500, height: 400 },
    );
    expect(layout.size).toBe(4);
    expect(layout.get('nope')).toBeUndefined();
  });

  it('handles narrow viewport: focused.w clamped so siblings fit at least 220px column', () => {
    // viewport=800, focused at x=8 → maxWByViewport = 800 - 8 - 220 - 8 - 8 = 556.
    // Natural 760 clamps to 556 (in [project.minW=480, 556]).
    const ds = flatProjects();
    const layout = computeTreemap(
      ds,
      { focusedId: 'p1', expandedId: null },
      { width: 800, height: 800 },
      { width: 760, height: 500 },
    );
    const focused = layout.get('p1')!;
    expect(focused.w).toBeLessThanOrEqual(556);
    expect(focused.w).toBeGreaterThanOrEqual(480); // never below minW
  });
});

describe('computeTreemap — scatter (active context)', () => {
  // Иерархия razrabotka-style:
  //   global-assistant (top)
  //   razrabotka       (top, group with kids)
  //     ai-assistants  (group with grandkids)
  //       cowork-assistant
  //       search-assistant
  //     economic-magazine
  //   infopole         (top)
  //   communications   (top)
  function razrabotkaFixture(): Domain[] {
    return [
      makeDomain({ id: 'global-assistant', kind: 'global', name: 'Global', parent_id: null }),
      makeDomain({ id: 'razrabotka', kind: 'group', name: 'Razrabotka', parent_id: null }),
      makeDomain({ id: 'ai-assistants', kind: 'group', name: 'AI Assistants', parent_id: 'razrabotka' }),
      makeDomain({ id: 'cowork-assistant', kind: 'project', name: 'Cowork', parent_id: 'ai-assistants' }),
      makeDomain({ id: 'search-assistant', kind: 'project', name: 'Search', parent_id: 'ai-assistants' }),
      makeDomain({ id: 'economic-magazine', kind: 'project', name: 'Econ', parent_id: 'razrabotka' }),
      makeDomain({ id: 'infopole', kind: 'sketch', name: 'Infopole', parent_id: null }),
      makeDomain({ id: 'communications', kind: 'sketch', name: 'Comms', parent_id: null }),
    ];
  }

  it('focus razrabotka: scatter = its children, packed = top minus razrabotka', () => {
    const ds = razrabotkaFixture();
    const layout = computeTreemap(
      ds,
      { focusedId: 'razrabotka', expandedId: null },
      VIEWPORT,
      { width: 600, height: 400 },
    );
    // Focused tile present.
    expect(layout.get('razrabotka')).toBeDefined();
    // Scatter children — должны быть в layout как отдельные плитки.
    expect(layout.get('ai-assistants')).toBeDefined();
    expect(layout.get('economic-magazine')).toBeDefined();
    // Packed top-level (минус razrabotka).
    expect(layout.get('global-assistant')).toBeDefined();
    expect(layout.get('infopole')).toBeDefined();
    expect(layout.get('communications')).toBeDefined();
    // Razrabotka is its own topAncestor — нет дубля.
    // ai-assistants children (grandkids) — пакуются ВНУТРИ ai-assistants rect
    // как поддерево, не выходят на canvas как отдельные плитки.
    const aiRect = layout.get('ai-assistants')!;
    const coworkRect = layout.get('cowork-assistant');
    if (coworkRect) {
      // Если присутствует — должен лежать внутри ai-assistants rect.
      expect(coworkRect.x).toBeGreaterThanOrEqual(aiRect.x - 0.5);
      expect(coworkRect.y).toBeGreaterThanOrEqual(aiRect.y - 0.5);
      expect(coworkRect.x + coworkRect.w).toBeLessThanOrEqual(aiRect.x + aiRect.w + 0.5);
      expect(coworkRect.y + coworkRect.h).toBeLessThanOrEqual(aiRect.y + aiRect.h + 0.5);
    }
  });

  it('focus cowork-assistant (grandchild): scatter = ai-assistants other children, packed = top minus razrabotka', () => {
    const ds = razrabotkaFixture();
    const layout = computeTreemap(
      ds,
      { focusedId: 'cowork-assistant', expandedId: null },
      VIEWPORT,
      { width: 500, height: 350 },
    );
    expect(layout.get('cowork-assistant')).toBeDefined();
    // Scatter: search-assistant (sibling под общим parent ai-assistants).
    expect(layout.get('search-assistant')).toBeDefined();
    // Packed top-level (топ-предок focused — razrabotka, исключён).
    expect(layout.get('global-assistant')).toBeDefined();
    expect(layout.get('infopole')).toBeDefined();
    expect(layout.get('communications')).toBeDefined();
    // razrabotka исключён (он top-ancestor focused).
    expect(layout.get('razrabotka')).toBeUndefined();
    // ai-assistants — родитель focused, не входит ни в scatter ни в packed.
    expect(layout.get('ai-assistants')).toBeUndefined();
    // economic-magazine (uncle) — не в scatter (не sibling под ai-assistants),
    // не в packed (не top-level).
    expect(layout.get('economic-magazine')).toBeUndefined();
  });

  it('focus infopole (top-level no kids): no scatter, packed = top minus infopole', () => {
    const ds = razrabotkaFixture();
    const layout = computeTreemap(
      ds,
      { focusedId: 'infopole', expandedId: null },
      VIEWPORT,
      { width: 400, height: 300 },
    );
    expect(layout.get('infopole')).toBeDefined();
    expect(layout.get('global-assistant')).toBeDefined();
    expect(layout.get('razrabotka')).toBeDefined();
    expect(layout.get('communications')).toBeDefined();
    // razrabotka children при этом могут быть пакованы ВНУТРИ razrabotka rect
    // (стандартная packed-логика — sub-tree через d3-treemap).
  });
});

describe('computeTreemap — expanded', () => {
  it('returns single rect equal to full viewport when expandedId is set', () => {
    const ds = flatProjects();
    const layout = computeTreemap(
      ds,
      { focusedId: null, expandedId: 'p2' },
      VIEWPORT,
    );
    expect(layout.size).toBe(1);
    const rect = layout.get('p2')!;
    expect(rect).toEqual({ x: 0, y: 0, w: VIEWPORT.width, h: VIEWPORT.height });
  });
});

describe('computeTreemap — edge cases', () => {
  it('returns empty Map for empty domains array', () => {
    const layout = computeTreemap([], { focusedId: null, expandedId: null }, VIEWPORT);
    expect(layout.size).toBe(0);
  });

  it('returns empty Map when viewport width=0 or height=0', () => {
    const ds = flatProjects();
    const zeroWidth = computeTreemap(
      ds,
      { focusedId: null, expandedId: null },
      { width: 0, height: 800 },
    );
    expect(zeroWidth.size).toBe(0);
    const zeroHeight = computeTreemap(
      ds,
      { focusedId: null, expandedId: null },
      { width: 1200, height: 0 },
    );
    expect(zeroHeight.size).toBe(0);
  });

  it('does not throw when focusedId points to a non-existent id; returns rects for all top-level domains', () => {
    // Pinned behaviour: focusDistance returns 3 for every domain when focused is not found
    // (treemap.ts:51-52 — if (!focused) return 3). All weights collapse to parentSibling * 0.5,
    // so layout still produces rects for every top-level domain — overview-like (uniform-ish)
    // but with different absolute weights than overview state.
    const ds = flatProjects();
    const layout = computeTreemap(
      ds,
      { focusedId: 'does-not-exist', expandedId: null },
      VIEWPORT,
    );
    expect(layout.size).toBe(4);
    expect(layout.get('p1')).toBeDefined();
    expect(layout.get('p2')).toBeDefined();
    expect(layout.get('p3')).toBeDefined();
    expect(layout.get('p4')).toBeDefined();
    // Phantom focused id is not present in the layout
    expect(layout.get('does-not-exist')).toBeUndefined();
  });
});

describe('focusDistance', () => {
  it('returns 0 for self', () => {
    const ds = flatProjects();
    expect(focusDistance(ds[0], 'p1', ds)).toBe(0);
  });

  it('returns 1 for sibling (same parent_id)', () => {
    const ds = withGroupChildren();
    const cowork = ds.find((d) => d.id === 'cowork-assistant')!;
    expect(focusDistance(cowork, 'okr-assistant', ds)).toBe(1);
  });

  it('returns 1 for two top-level domains (both parents null)', () => {
    const ds = flatProjects();
    expect(focusDistance(ds[1], 'p1', ds)).toBe(1);
  });

  it('returns 2 for uncle (top-level vs child of group)', () => {
    const ds = withGroupChildren();
    const economic = ds.find((d) => d.id === 'economic-magazine')!;
    // Focus on cowork (child of ai-assistants); economic is top-level → uncle, distance 2
    expect(focusDistance(economic, 'cowork-assistant', ds)).toBe(2);
  });

  it('returns 2 for parent-of-focused (group containing focused child)', () => {
    const ds = withGroupChildren();
    const group = ds.find((d) => d.id === 'ai-assistants')!;
    expect(focusDistance(group, 'cowork-assistant', ds)).toBe(2);
  });
});

describe('weightFor', () => {
  it('uses overview weight when no focus', () => {
    const ds = flatProjects();
    const w = weightFor(ds[0], { focusedId: null, expandedId: null }, ds);
    expect(w).toBe(NATURAL_WEIGHT.project.overview);
  });

  it('uses focusedSelf for focused', () => {
    const ds = flatProjects();
    const w = weightFor(ds[0], { focusedId: 'p1', expandedId: null }, ds);
    expect(w).toBe(NATURAL_WEIGHT.project.focusedSelf);
  });

  it('uses siblingOfFocused for distance-1 sibling', () => {
    const ds = flatProjects();
    const w = weightFor(ds[1], { focusedId: 'p1', expandedId: null }, ds);
    expect(w).toBe(NATURAL_WEIGHT.project.siblingOfFocused);
  });

  it('uses parentSibling for distance-2 uncle', () => {
    const ds = withGroupChildren();
    const economic = ds.find((d) => d.id === 'economic-magazine')!;
    const w = weightFor(economic, { focusedId: 'cowork-assistant', expandedId: null }, ds);
    expect(w).toBe(NATURAL_WEIGHT.project.parentSibling);
  });

  it('uses parentSibling * 0.5 for distance ≥ 3 (deep cross-branch)', () => {
    // Конструируем 3-уровневую иерархию:
    //   top group A          (parent_id: null)
    //   top group B          (parent_id: null)  — sibling of A
    //   A1   = child of A    (parent_id: 'A')
    //   A1a  = child of A1   (parent_id: 'A1') — focused
    //   B1   = child of B    (parent_id: 'B')  — domain под тестом
    //
    // focusDistance(B1, 'A1a', ds): fp='A1', dp='B', оба не-null,
    // ни один не равен parent другого → попадаем в default-ветку → 3.
    // weightFor должен вернуть parentSibling * 0.5.
    const ds: Domain[] = [
      makeDomain({ id: 'A', kind: 'group', name: 'A', parent_id: null }),
      makeDomain({ id: 'B', kind: 'group', name: 'B', parent_id: null }),
      makeDomain({ id: 'A1', kind: 'project', name: 'A1', parent_id: 'A' }),
      makeDomain({ id: 'A1a', kind: 'project', name: 'A1a', parent_id: 'A1' }),
      makeDomain({ id: 'B1', kind: 'project', name: 'B1', parent_id: 'B' }),
    ];
    const b1 = ds.find((d) => d.id === 'B1')!;
    const w = weightFor(b1, { focusedId: 'A1a', expandedId: null }, ds);
    expect(w).toBe(NATURAL_WEIGHT.project.parentSibling * 0.5);
  });
});
