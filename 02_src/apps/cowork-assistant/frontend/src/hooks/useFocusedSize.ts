import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Tracks the natural rendered size of the focused tile via ResizeObserver.
 *
 * Returns `{ size, ref, reset }`:
 *   - `size`: latest measured `{ width, height }` in CSS pixels, or `null` until first measure.
 *   - `ref`: callback-ref to attach on the focused tile root (only when focused).
 *   - `reset`: clears the size — call when focus changes so the new focused tile is
 *     measured fresh (avoids stale measurements between focus targets).
 *
 * Используется для §3.7 «по контенту, не больше»: focused-плитка временно рендерится
 * в CSS-режиме `width:max-content; height:max-content` (с min/max-bounds), мы измеряем
 * её фактический bbox и передаём в treemap, чтобы соседи аккуратно заняли остаток canvas.
 */
export function useFocusedSize(): {
  size: { width: number; height: number } | null;
  ref: (el: HTMLElement | null) => void;
  reset: () => void;
} {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const observerRef = useRef<ResizeObserver | null>(null);

  const ref = useCallback((el: HTMLElement | null) => {
    if (observerRef.current) {
      observerRef.current.disconnect();
      observerRef.current = null;
    }
    if (!el) return;
    if (typeof ResizeObserver === 'undefined') return;

    const ro = new ResizeObserver((entries) => {
      for (const e of entries) {
        // Read content-box (contentRect): tile.style.width/height — content-box
        // (default box-sizing). Использовать offsetWidth/Height нельзя — они
        // включают border, и значение, ушедшее назад в layout как `width: Xpx`,
        // на следующем кадре прочитается как X+2border → бесконечная feedback-петля.
        setSize({ width: e.contentRect.width, height: e.contentRect.height });
      }
    });
    ro.observe(el);
    observerRef.current = ro;
    // Seed immediately, before first observation fires. clientWidth/Height —
    // тоже content-box, ровно та величина, что мы дальше выставляем как inline width/height.
    setSize({ width: el.clientWidth, height: el.clientHeight });
  }, []);

  const reset = useCallback(() => {
    setSize(null);
  }, []);

  useEffect(() => {
    return () => {
      if (observerRef.current) {
        observerRef.current.disconnect();
        observerRef.current = null;
      }
    };
  }, []);

  return { size, ref, reset };
}
