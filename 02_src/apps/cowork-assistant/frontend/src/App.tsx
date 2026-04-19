import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchDomains } from '@/api/client';
import { useFLIP } from '@/hooks/useFLIP';
import { useDomainChat } from '@/hooks/useDomainChat';
import { PanelFor } from '@/components/panels/PanelFor';
import { Icon } from '@/components/primitives/Icon';
import type { Domain } from '@/types/domain';

type Span = { cols: number; rows: number };
type Layout = Record<string, Span>;
type StateName = 'overview' | 'economic' | 'ai';

const BASE_STATE: Layout = {
  'label-dev': { cols: 12, rows: 1 },
  'global-assistant': { cols: 4, rows: 3 },
  'ai-assistants': { cols: 4, rows: 3 },
  'economic-magazine': { cols: 4, rows: 3 },
  'graph-parsing-714': { cols: 3, rows: 3 },
  'deep-research-listing': { cols: 3, rows: 3 },
  'graph-parsing-706': { cols: 3, rows: 3 },
  'team-assistant': { cols: 3, rows: 3 },
  infopole: { cols: 6, rows: 2 },
  communications: { cols: 6, rows: 2 },
};

const FOCUS_ECONOMIC: Layout = {
  'economic-magazine': { cols: 8, rows: 7 },
  'global-assistant': { cols: 4, rows: 3 },
  'ai-assistants': { cols: 4, rows: 2 },
  'graph-parsing-714': { cols: 2, rows: 2 },
  'graph-parsing-706': { cols: 2, rows: 2 },
  'deep-research-listing': { cols: 3, rows: 2 },
  'team-assistant': { cols: 3, rows: 2 },
  infopole: { cols: 3, rows: 2 },
  communications: { cols: 3, rows: 2 },
};

const FOCUS_AI: Layout = {
  'ai-assistants': { cols: 8, rows: 7 },
  'global-assistant': { cols: 4, rows: 3 },
  'economic-magazine': { cols: 4, rows: 2 },
  'graph-parsing-714': { cols: 2, rows: 2 },
  'graph-parsing-706': { cols: 2, rows: 2 },
  'deep-research-listing': { cols: 3, rows: 2 },
  'team-assistant': { cols: 3, rows: 2 },
  infopole: { cols: 3, rows: 2 },
  communications: { cols: 3, rows: 2 },
};

const LAYOUTS: Record<StateName, Layout> = { overview: BASE_STATE, economic: FOCUS_ECONOMIC, ai: FOCUS_AI };

const ORDER: Record<StateName, string[]> = {
  overview: ['label-dev', 'global-assistant', 'ai-assistants', 'economic-magazine', 'graph-parsing-714', 'deep-research-listing', 'graph-parsing-706', 'team-assistant', 'infopole', 'communications'],
  economic: ['economic-magazine', 'global-assistant', 'ai-assistants', 'graph-parsing-714', 'graph-parsing-706', 'deep-research-listing', 'team-assistant', 'infopole', 'communications'],
  ai: ['ai-assistants', 'global-assistant', 'economic-magazine', 'graph-parsing-714', 'graph-parsing-706', 'deep-research-listing', 'team-assistant', 'infopole', 'communications'],
};

const STATE_LABELS: Record<StateName, { title: string; note: string }> = {
  overview: { title: 'ровный обзор', note: 'все панели в естественных размерах' },
  economic: { title: 'focus · economic-magazine', note: 'проект умеренно расширен, соседи сжались' },
  ai: { title: 'focus · ai-assistants', note: 'домен-группа раскрыла суб-проекты и чат' },
};

export default function App() {
  const [state, setState] = useState<StateName>('overview');
  const [domains, setDomains] = useState<Domain[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchDomains()
      .then((list) => setDomains(list))
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setState('overview');
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const register = useFLIP(state);

  const focusedId = state === 'overview' ? null : state === 'economic' ? 'economic-magazine' : 'ai-assistants';

  const onTileClick = useCallback(
    (d: Domain) => {
      if (d.id === 'economic-magazine') setState(state === 'economic' ? 'overview' : 'economic');
      else if (d.id === 'ai-assistants') setState(state === 'ai' ? 'overview' : 'ai');
    },
    [state],
  );

  const domainById = useMemo(() => Object.fromEntries((domains ?? []).map((d) => [d.id, d])), [domains]);
  const now = new Date();
  const timeStr = now.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

  if (error) return <div style={{ padding: 40, fontFamily: 'sans-serif', color: '#B34D3C' }}>Не удалось загрузить домены: {error}</div>;
  if (!domains) return <div style={{ padding: 40, fontFamily: 'sans-serif' }}>Загружаем домены…</div>;

  const layout = LAYOUTS[state];
  const order = ORDER[state];

  return (
    <div className="app" data-screen-label={`home-${state}`}>
      <header className="top-bar">
        <div className="top-left">
          <span className="brand-mark" />
          <span className="brand-wordmark">cowork</span>
        </div>
        <div className="top-center">
          <span className="state-title">{STATE_LABELS[state].title}</span>
          <span className="state-note">{STATE_LABELS[state].note}</span>
        </div>
        <div className="top-right">
          <span>Евгений</span>
          <span className="top-sep">·</span>
          <span className="top-time">{timeStr}</span>
        </div>
      </header>

      <StateSwitcher state={state} onChange={setState} />

      <main className="canvas">
        <div className={`bento bento--${state}`}>
          {order.map((id) => {
            if (id === 'label-dev') {
              return (
                <div
                  key={id}
                  className="domain-label domain-label--accent"
                  style={{ gridColumn: `span ${layout[id].cols}`, gridRow: `span ${layout[id].rows}` }}
                >
                  <span className="domain-label-dot" />
                  <span className="domain-label-title">Разработки</span>
                  <span className="domain-label-sub">домен · 7 проектов + global</span>
                </div>
              );
            }
            const d = domainById[id];
            if (!d) return null;
            return (
              <Tile
                key={d.id}
                domain={d}
                span={layout[d.id]}
                focused={focusedId === d.id}
                dim={!!focusedId && focusedId !== d.id && d.kind !== 'global'}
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
        <span>
          клик по <em>economic-magazine</em> или <em>ai-assistants</em> — focus
        </span>
      </footer>
    </div>
  );
}

interface TileProps {
  domain: Domain;
  span: Span;
  focused: boolean;
  dim: boolean;
  register: (id: string, el: HTMLElement | null) => void;
  onClick: () => void;
}

function Tile({ domain, span, focused, dim, register, onClick }: TileProps) {
  const clickable = domain.id === 'economic-magazine' || domain.id === 'ai-assistants';
  const { messages, streaming, send } = useDomainChat(domain.id);

  return (
    <div
      ref={(el) => register(domain.id, el)}
      className={
        'tile' +
        ` tile--${domain.kind}` +
        (focused ? ' tile--focused' : '') +
        (dim ? ' tile--dim' : '') +
        (clickable ? ' tile--clickable' : '')
      }
      style={{ gridColumn: `span ${span.cols}`, gridRow: `span ${span.rows}` }}
      onClick={clickable ? onClick : undefined}
      data-domain={domain.id}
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

function StateSwitcher({ state, onChange }: { state: StateName; onChange: (s: StateName) => void }) {
  const items: { id: StateName; label: string }[] = [
    { id: 'overview', label: 'overview' },
    { id: 'economic', label: 'focus · economic' },
    { id: 'ai', label: 'focus · ai-assistants' },
  ];
  return (
    <div className="switcher" role="tablist">
      {items.map((it) => (
        <button
          key={it.id}
          className={'switcher-btn ' + (state === it.id ? 'switcher-btn--active' : '')}
          onClick={() => onChange(it.id)}
          role="tab"
          aria-selected={state === it.id}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}
