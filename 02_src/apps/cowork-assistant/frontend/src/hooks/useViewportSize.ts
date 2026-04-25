import { useCallback, useEffect, useRef, useState } from 'react';

export type ViewportSize = { width: number; height: number };

/**
 * Tracks the size of a referenced element via ResizeObserver.
 *
 * Returns `{ size, ref }`:
 *   - `size`: current `{ width, height }` in CSS pixels (от clientWidth/clientHeight).
 *   - `ref`: callback-ref, который нужно повесить на отслеживаемый элемент.
 *
 * Callback-ref гарантирует, что мы подхватим элемент в момент его mount,
 * даже если он рендерится не на первом кадре (например, после
 * асинхронной загрузки данных).
 */
export function useViewportSize(): {
  size: ViewportSize;
  ref: (el: HTMLElement | null) => void;
} {
  const [size, setSize] = useState<ViewportSize>({ width: 0, height: 0 });
  const observerRef = useRef<ResizeObserver | null>(null);
  const elRef = useRef<HTMLElement | null>(null);

  const ref = useCallback((el: HTMLElement | null) => {
    if (observerRef.current) {
      observerRef.current.disconnect();
      observerRef.current = null;
    }
    elRef.current = el;
    if (!el) return;

    const ro = new ResizeObserver(() => {
      setSize({ width: el.clientWidth, height: el.clientHeight });
    });
    ro.observe(el);
    observerRef.current = ro;
    setSize({ width: el.clientWidth, height: el.clientHeight });
  }, []);

  // Cleanup on unmount.
  useEffect(() => {
    return () => {
      if (observerRef.current) {
        observerRef.current.disconnect();
        observerRef.current = null;
      }
    };
  }, []);

  return { size, ref };
}
