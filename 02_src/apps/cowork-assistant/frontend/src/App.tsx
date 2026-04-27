import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchDomains } from '@/api/client';
import { useDomainChat } from '@/hooks/useDomainChat';
import { useViewportSize } from '@/hooks/useViewportSize';
import { useFocusedSize } from '@/hooks/useFocusedSize';
import { PanelFor } from '@/components/panels/PanelFor';
import { DomainCanvas } from '@/components/canvas/DomainCanvas';
import { Icon } from '@/components/primitives/Icon';
import { focusBoundsFor, getVisualClass, isFocusable, renderOrder } from '@/utils/layout';
import { computeTreemap, type Rect, type ViewState } from '@/utils/treemap';
import type { Domain } from '@/types/domain';

export default function App() {
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [domains, setDomains] = useState<Domain[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  // View mode derived state
  const viewMode: 'overview' | 'focused' | 'expanded' =
    expandedId !== null ? 'expanded' : focusedId !== null ? 'focused' : 'overview';

  useEffect(() => {
    fetchDomains()
      .then((list) => setDomains(list))
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      if (expandedId !== null) {
        setExpandedId(null); // expand → focus
        return;
      }
      if (focusedId !== null) {
        setFocusedId(null); // focus → overview
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [focusedId, expandedId]);

  const onTileClick = useCallback(
    (d: Domain) => {
      if (!isFocusable(d)) return;
      setFocusedId((prev) => (prev === d.id ? null : d.id));
    },
    [],
  );

  const { size: viewport, ref: bentoRef } = useViewportSize();
  const { size: focusedSize, ref: focusedRef, reset: resetFocusedSize } = useFocusedSize();

  // When focus target changes, drop stale measurement so the new tile is sized fresh.
  // The new measurement arrives one frame later via ResizeObserver.
  useEffect(() => {
    resetFocusedSize();
  }, [focusedId, resetFocusedSize]);

  const view: ViewState = useMemo(
    () => ({ focusedId, expandedId }),
    [focusedId, expandedId],
  );

  const layout = useMemo(() => {
    if (!domains) return new Map<string, Rect>();
    return computeTreemap(domains, view, viewport, focusedSize);
  }, [domains, view, viewport.width, viewport.height, focusedSize?.width, focusedSize?.height]);

  const order: Domain[] = useMemo(() => {
    if (!domains) return [];
    return renderOrder(domains, focusedId);
  }, [domains, focusedId]);

  const focusedDomain = focusedId ? domains?.find((d) => d.id === focusedId) ?? null : null;
  const expandedDomain = expandedId ? domains?.find((d) => d.id === expandedId) ?? null : null;

  const now = new Date();
  const timeStr = now.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

  if (error) return <div style={{ padding: 40, fontFamily: 'sans-serif', color: '#B34D3C' }}>Не удалось загрузить домены: {error}</div>;
  if (!domains) return <div style={{ padding: 40, fontFamily: 'sans-serif' }}>Загружаем домены…</div>;

  const stateName =
    viewMode === 'expanded'
      ? `expand-${expandedId}`
      : viewMode === 'focused'
        ? `focus-${focusedId}`
        : 'overview';

  return (
    <div className="app" data-screen-label={`home-${stateName}`} data-view-mode={viewMode}>
      <header className="top-bar">
        <div className="top-left">
          <span className="brand-mark" />
          <span className="brand-wordmark">cowork</span>
        </div>
        <div className="top-center">
          <span className="state-title">
            {expandedDomain ? (
              <>
                expand · <em>{expandedDomain.name}</em>
              </>
            ) : focusedDomain ? (
              <>
                focus · <em>{focusedDomain.name}</em>
              </>
            ) : (
              'ровный обзор'
            )}
          </span>
          <span className="state-note">
            {expandedDomain
              ? 'Esc — свернуть до focus'
              : focusedDomain
                ? 'клик по фону или Esc — вернуться'
                : 'клик по любой панели — focus'}
          </span>
        </div>
        <div className="top-right">
          <span>Евгений</span>
          <span className="top-sep">·</span>
          <span className="top-time">{timeStr}</span>
        </div>
      </header>

      <main className="canvas">
        <div className="bento" ref={bentoRef}>
          {viewMode !== 'expanded' &&
            order.map((d) => {
              const isFocused = focusedId === d.id;
              const rect = layout.get(d.id);
              // Focused tile перед первым измерением (focusedSize === null) рендерится
              // в CSS-режиме width/height: max-content (с min/max bounds), чтобы дать
              // ResizeObserver измерить его natural-размер. После измерения layout
              // вернёт rect и плитка перейдёт в JS-managed sizing через transition.
              const measuring = isFocused && focusedSize == null;
              if (!measuring && !rect) return null;
              const bounds = isFocused ? focusBoundsFor(d.kind, viewport.height) : null;
              return (
                <Tile
                  key={d.id}
                  domain={d}
                  allDomains={domains}
                  rect={rect ?? null}
                  focused={isFocused}
                  measuring={measuring}
                  bounds={bounds}
                  measureRef={isFocused ? focusedRef : undefined}
                  dim={!!focusedId && focusedId !== d.id && d.kind !== 'global'}
                  clickable={isFocusable(d)}
                  onClick={() => onTileClick(d)}
                  onExpand={isFocused ? () => setExpandedId(d.id) : undefined}
                />
              );
            })}
        </div>
      </main>

      {viewMode === 'expanded' && expandedDomain && (
        <DomainCanvasMount
          domain={expandedDomain}
          allDomains={domains}
          onClose={() => setExpandedId(null)}
        />
      )}

      <footer className="bottom-hint">
        <span className="hint-key">Esc</span>
        <span>{viewMode === 'expanded' ? 'свернуть до focus' : 'сбросить фокус'}</span>
        <span className="hint-sep">·</span>
        <span>
          {viewMode === 'focused' ? 'клик ⤢ — раскрыть' : 'клик по любой панели — focus'}
        </span>
      </footer>
    </div>
  );
}

interface DomainCanvasMountProps {
  domain: Domain;
  allDomains: Domain[];
  onClose: () => void;
}

function DomainCanvasMount({ domain, allDomains, onClose }: DomainCanvasMountProps) {
  const { messages, streaming, send } = useDomainChat(domain.id);
  return (
    <DomainCanvas
      domain={domain}
      allDomains={allDomains}
      messages={messages}
      streaming={streaming}
      onSend={send}
      onClose={onClose}
    />
  );
}

interface TileProps {
  domain: Domain;
  allDomains: Domain[];
  rect: Rect | null;
  focused: boolean;
  /** True when focused tile is in pre-measurement mode (size determined by CSS max-content). */
  measuring: boolean;
  /** Min/max bounds applied as inline CSS when measuring. Null when not focused. */
  bounds: { minW: number; maxW: number; minH: number; maxH: number } | null;
  /** Callback-ref for ResizeObserver — only set on focused tile. */
  measureRef?: (el: HTMLElement | null) => void;
  dim: boolean;
  clickable: boolean;
  onClick: () => void;
  onExpand?: () => void;
}

function Tile({
  domain,
  allDomains,
  rect,
  focused,
  measuring,
  bounds,
  measureRef,
  dim,
  clickable,
  onClick,
  onExpand,
}: TileProps) {
  const { messages, streaming, send } = useDomainChat(domain.id);

  // Two render modes:
  //   1. measuring (focused, no bbox yet): width/height = max-content + min/max bounds.
  //      Tile is positioned at top-left so ResizeObserver gets a clean natural-size measurement.
  //   2. positioned (rect available): JS-driven width/height/transform from layout map.
  //      CSS transition animates from "measuring" → "positioned" once measurement arrives.
  const style: React.CSSProperties = measuring && bounds
    ? {
        position: 'absolute',
        top: 0,
        left: 0,
        width: 'max-content',
        height: 'max-content',
        minWidth: `${bounds.minW}px`,
        maxWidth: `${bounds.maxW}px`,
        minHeight: `${bounds.minH}px`,
        maxHeight: `${bounds.maxH}px`,
      }
    : rect
      ? {
          position: 'absolute',
          transform: `translate3d(${rect.x}px, ${rect.y}px, 0)`,
          width: `${rect.w}px`,
          height: `${rect.h}px`,
        }
      : { position: 'absolute', visibility: 'hidden' as const };

  return (
    <div
      ref={measureRef}
      className={
        'tile' +
        ` tile--${getVisualClass(domain)}` +
        (focused ? ' tile--focused' : '') +
        (measuring ? ' tile--measuring' : '') +
        (dim ? ' tile--dim' : '') +
        (clickable ? ' tile--clickable' : '')
      }
      style={style}
      onClick={clickable ? onClick : undefined}
      data-domain={domain.id}
      data-tile-id={domain.id}
      data-screen-label={`domain-${domain.id}`}
    >
      <div className="tile-inner">
        <PanelFor
          domain={domain}
          allDomains={allDomains}
          focused={focused}
          messages={messages}
          streaming={streaming}
          onSend={send}
          onExpand={onExpand}
        />
      </div>
      {focused && (
        <button
          className="tile-close"
          onClick={(e) => {
            e.stopPropagation();
            onClick();
          }}
          aria-label="Сбросить фокус"
        >
          <Icon name="x" size={13} color="var(--text-secondary)" />
        </button>
      )}
    </div>
  );
}
