import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchDomains } from '@/api/client';
import { useFLIP } from '@/hooks/useFLIP';
import { useDomainChat } from '@/hooks/useDomainChat';
import { useViewportSize } from '@/hooks/useViewportSize';
import { PanelFor } from '@/components/panels/PanelFor';
import { Icon } from '@/components/primitives/Icon';
import { getVisualClass, isFocusable, renderOrder } from '@/utils/layout';
import { computeTreemap, type Rect, type ViewState } from '@/utils/treemap';
import type { Domain } from '@/types/domain';

export default function App() {
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [domains, setDomains] = useState<Domain[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchDomains()
      .then((list) => setDomains(list))
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFocusedId(null);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const register = useFLIP(focusedId);

  const onTileClick = useCallback(
    (d: Domain) => {
      if (!isFocusable(d)) return;
      setFocusedId((prev) => (prev === d.id ? null : d.id));
    },
    [],
  );

  const { size: viewport, ref: bentoRef } = useViewportSize();

  const view: ViewState = useMemo(
    () => ({ focusedId, expandedId: null }),
    [focusedId],
  );

  const layout = useMemo(() => {
    if (!domains) return new Map<string, Rect>();
    return computeTreemap(domains, view, viewport);
  }, [domains, view, viewport.width, viewport.height]);

  const order: Domain[] = useMemo(() => {
    if (!domains) return [];
    return renderOrder(domains, focusedId);
  }, [domains, focusedId]);

  const focusedDomain = focusedId ? domains?.find((d) => d.id === focusedId) ?? null : null;

  const now = new Date();
  const timeStr = now.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

  if (error) return <div style={{ padding: 40, fontFamily: 'sans-serif', color: '#B34D3C' }}>Не удалось загрузить домены: {error}</div>;
  if (!domains) return <div style={{ padding: 40, fontFamily: 'sans-serif' }}>Загружаем домены…</div>;

  const stateName = focusedId === null ? 'overview' : `focus-${focusedId}`;

  return (
    <div className="app" data-screen-label={`home-${stateName}`}>
      <header className="top-bar">
        <div className="top-left">
          <span className="brand-mark" />
          <span className="brand-wordmark">cowork</span>
        </div>
        <div className="top-center">
          <span className="state-title">
            {focusedDomain ? <>focus · <em>{focusedDomain.name}</em></> : 'ровный обзор'}
          </span>
          <span className="state-note">
            {focusedDomain ? 'клик по фону или Esc — вернуться' : 'клик по любой панели — focus'}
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
          {order.map((d) => {
            const rect = layout.get(d.id);
            if (!rect) return null;
            return (
              <Tile
                key={d.id}
                domain={d}
                rect={rect}
                focused={focusedId === d.id}
                dim={!!focusedId && focusedId !== d.id && d.kind !== 'global'}
                clickable={isFocusable(d)}
                register={register}
                onClick={() => onTileClick(d)}
              />
            );
          })}
        </div>
      </main>

      <footer className="bottom-hint">
        <span className="hint-key">Esc</span>
        <span>сбросить фокус</span>
        <span className="hint-sep">·</span>
        <span>клик по любой панели — focus</span>
      </footer>
    </div>
  );
}

interface TileProps {
  domain: Domain;
  rect: Rect;
  focused: boolean;
  dim: boolean;
  clickable: boolean;
  register: (id: string, el: HTMLElement | null) => void;
  onClick: () => void;
}

function Tile({ domain, rect, focused, dim, clickable, register, onClick }: TileProps) {
  const { messages, streaming, send } = useDomainChat(domain.id);

  const style: React.CSSProperties = {
    position: 'absolute',
    transform: `translate3d(${rect.x}px, ${rect.y}px, 0)`,
    width: `${rect.w}px`,
    height: `${rect.h}px`,
  };

  return (
    <div
      ref={(el) => register(domain.id, el)}
      className={
        'tile' +
        ` tile--${getVisualClass(domain)}` +
        (focused ? ' tile--focused' : '') +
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
        <PanelFor domain={domain} focused={focused} messages={messages} streaming={streaming} onSend={send} />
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
