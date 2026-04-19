import { useCallback, useLayoutEffect, useRef } from 'react';

type Rect = { x: number; y: number; w: number; h: number };

export function useFLIP(dep: unknown) {
  const refs = useRef<Record<string, HTMLElement>>({});
  const prevRects = useRef<Record<string, Rect>>({});

  const register = useCallback((id: string, el: HTMLElement | null) => {
    if (el) refs.current[id] = el;
    else delete refs.current[id];
  }, []);

  // snapshot BEFORE commit
  useLayoutEffect(() => {
    for (const [id, el] of Object.entries(refs.current)) {
      const r = el.getBoundingClientRect();
      prevRects.current[id] = { x: r.left, y: r.top, w: r.width, h: r.height };
    }
  });

  // invert + play AFTER commit
  useLayoutEffect(() => {
    for (const [id, el] of Object.entries(refs.current)) {
      const prev = prevRects.current[id];
      if (!prev) continue;
      const now = el.getBoundingClientRect();
      const dx = prev.x - now.x;
      const dy = prev.y - now.y;
      const sx = Math.max(0.05, prev.w / Math.max(1, now.width));
      const sy = Math.max(0.05, prev.h / Math.max(1, now.height));
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01) continue;
      el.animate(
        [
          { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
          { transform: 'translate(0, 0) scale(1, 1)' },
        ],
        { duration: 520, easing: 'cubic-bezier(0.32, 0.72, 0, 1)', fill: 'both' },
      );
      const inner = el.querySelector<HTMLElement>('.tile-inner');
      if (inner) {
        inner.animate(
          [
            { transform: `scale(${1 / sx}, ${1 / sy})`, transformOrigin: 'top left' },
            { transform: 'scale(1, 1)', transformOrigin: 'top left' },
          ],
          { duration: 520, easing: 'cubic-bezier(0.32, 0.72, 0, 1)', fill: 'both' },
        );
      }
    }
  }, [dep]);

  return register;
}
