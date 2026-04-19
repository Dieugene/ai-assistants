// Home canvas — v2. Three focus states with CSS Grid dense packing + FLIP animation.

const { useState, useRef, useEffect, useLayoutEffect, useCallback } = React;

// ---- Layout states -------------------------------------------------
// Grid is 12 cols × auto rows of 56px. Each state defines (cols, rows) span per domain.
// Dense auto-flow handles bin-packing; FLIP animates the delta.

// Grid is 12 cols × 9 rows. Each state's spans are designed to fully tile the grid.
//
// --- OVERVIEW ---
// row 1: domain label "Разработки" (span 12, row 1)
// rows 2-4: global(4) + ai-assistants(4) + economic-magazine(4) — 3 rows
// rows 5-7: 714(3) + deep(3) + 706(3) + team(3) — 3 rows
// rows 8-9: infopole(6) + communications(6) — 2 rows
// Инфополе/Коммуникации — такие же домены; их "доменность" читается через panel-eyebrow
// ("домен · 3 сигнала"), а не через отдельный label-ряд — чтобы влезть в viewport.
const BASE_STATE = {
  'label-dev':             { cols: 12, rows: 1 },
  'global-assistant':      { cols: 4, rows: 3 },
  'ai-assistants':         { cols: 4, rows: 3 },
  'economic-magazine':     { cols: 4, rows: 3 },
  'graph-parsing-714':     { cols: 3, rows: 3 },
  'deep-research-listing': { cols: 3, rows: 3 },
  'graph-parsing-706':     { cols: 3, rows: 3 },
  'team-assistant':        { cols: 3, rows: 3 },
  'infopole':              { cols: 6, rows: 2 },
  'communications':        { cols: 6, rows: 2 },
};

// --- FOCUS ECONOMIC ---
// rows 1-7 left: economic(8) — tall, fits chat
// rows 1-7 right (4 wide × 7 tall): global(4×3) + ai(4×2) + 714(2×2) + 706(2×2) = 3+2+2 = 7 ✓
// rows 8-9 (12 wide × 2 tall): deep(3) + team(3) + infopole(3) + communications(3) = 12 ✓
const FOCUS_ECONOMIC = {
  'economic-magazine':     { cols: 8, rows: 7 },
  'global-assistant':      { cols: 4, rows: 3 },
  'ai-assistants':         { cols: 4, rows: 2 },
  'graph-parsing-714':     { cols: 2, rows: 2 },
  'graph-parsing-706':     { cols: 2, rows: 2 },
  'deep-research-listing': { cols: 3, rows: 2 },
  'team-assistant':        { cols: 3, rows: 2 },
  'infopole':              { cols: 3, rows: 2 },
  'communications':        { cols: 3, rows: 2 },
};

// --- FOCUS AI-ASSISTANTS ---
// rows 1-7 left: ai-assistants(8) — biggest: sub-panels expanded + chat
// rows 1-7 right (4 wide × 7 tall): global(4×3) + economic(4×2) + 714(2×2) + 706(2×2) = 3+2+2 = 7 ✓
// rows 8-9 (12 wide × 2 tall): deep(3) + team(3) + infopole(3) + communications(3) = 12 ✓
const FOCUS_AI = {
  'ai-assistants':         { cols: 8, rows: 7 },
  'global-assistant':      { cols: 4, rows: 3 },
  'economic-magazine':     { cols: 4, rows: 2 },
  'graph-parsing-714':     { cols: 2, rows: 2 },
  'graph-parsing-706':     { cols: 2, rows: 2 },
  'deep-research-listing': { cols: 3, rows: 2 },
  'team-assistant':        { cols: 3, rows: 2 },
  'infopole':              { cols: 3, rows: 2 },
  'communications':        { cols: 3, rows: 2 },
};

const LAYOUTS = {
  overview:  BASE_STATE,
  economic:  FOCUS_ECONOMIC,
  ai:        FOCUS_AI,
};

// Render order per state — dense auto-flow places items greedily in DOM order,
// so the first item should be the big (focused) one.
const ORDER = {
  overview: ['label-dev',
             'global-assistant', 'ai-assistants', 'economic-magazine',
             'graph-parsing-714', 'deep-research-listing', 'graph-parsing-706', 'team-assistant',
             'infopole', 'communications'],
  economic: ['economic-magazine', 'global-assistant', 'ai-assistants',
             'graph-parsing-714', 'graph-parsing-706',
             'deep-research-listing', 'team-assistant', 'infopole', 'communications'],
  ai:       ['ai-assistants', 'global-assistant', 'economic-magazine',
             'graph-parsing-714', 'graph-parsing-706',
             'deep-research-listing', 'team-assistant', 'infopole', 'communications'],
};

const STATE_LABELS = {
  overview: { title: 'ровный обзор', note: 'все панели в естественных размерах' },
  economic: { title: 'focus · economic-magazine', note: 'проект умеренно расширен, соседи сжались' },
  ai:       { title: 'focus · ai-assistants', note: 'домен-группа раскрыла суб-проекты и чат' },
};

// ---- FLIP ---------------------------------------------------------

function useFLIP(layoutState) {
  const refs = useRef({});          // id → DOM node
  const prevRects = useRef({});     // id → {x,y,w,h}

  const register = useCallback((id, el) => {
    if (el) refs.current[id] = el;
    else delete refs.current[id];
  }, []);

  // Snapshot BEFORE React commits the new layout
  useLayoutEffect(() => {
    Object.entries(refs.current).forEach(([id, el]) => {
      const r = el.getBoundingClientRect();
      prevRects.current[id] = { x: r.left, y: r.top, w: r.width, h: r.height };
    });
  });

  // After commit — invert + play
  useLayoutEffect(() => {
    Object.entries(refs.current).forEach(([id, el]) => {
      const prev = prevRects.current[id];
      if (!prev) return;
      const now = el.getBoundingClientRect();
      const dx = prev.x - now.x;
      const dy = prev.y - now.y;
      const sx = Math.max(0.05, prev.w / Math.max(1, now.w));
      const sy = Math.max(0.05, prev.h / Math.max(1, now.h));
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01) return;
      el.animate(
        [
          { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
          { transform: 'translate(0, 0) scale(1, 1)' },
        ],
        { duration: 520, easing: 'cubic-bezier(0.32, 0.72, 0, 1)', fill: 'both' }
      );
      // Counter-scale inner content so it doesn't get squashed during the tween
      const inner = el.querySelector('.tile-inner');
      if (inner) {
        inner.animate(
          [
            { transform: `scale(${1/sx}, ${1/sy})`, transformOrigin: 'top left' },
            { transform: 'scale(1, 1)', transformOrigin: 'top left' },
          ],
          { duration: 520, easing: 'cubic-bezier(0.32, 0.72, 0, 1)', fill: 'both' }
        );
      }
    });
  }, [layoutState]);

  return register;
}

// ---- App ----------------------------------------------------------

function App() {
  const [state, setState] = useState('overview');
  const [focusedId, setFocusedId] = useState(null);

  // Sync state ↔ focusedId
  useEffect(() => {
    if (state === 'overview') setFocusedId(null);
    else if (state === 'economic') setFocusedId('economic-magazine');
    else if (state === 'ai') setFocusedId('ai-assistants');
  }, [state]);

  const register = useFLIP(state);

  const onTileClick = (d) => {
    if (d.id === 'economic-magazine') setState(state === 'economic' ? 'overview' : 'economic');
    else if (d.id === 'ai-assistants') setState(state === 'ai' ? 'overview' : 'ai');
  };

  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') setState('overview'); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const layout = LAYOUTS[state];
  const order = ORDER[state];
  const domainById = Object.fromEntries(window.DOMAINS.map(d => [d.id, d]));
  const now = new Date();
  const timeStr = now.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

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
          {order.map(id => {
            // Domain section labels (overview only)
            if (id.startsWith('label-')) {
              const labels = {
                'label-dev':  { title: 'Разработки',  sub: 'домен · 7 проектов + global', accent: true },
                'label-info': { title: 'Инфополе',    sub: 'домен · 3 сигнала', accent: false },
                'label-comm': { title: 'Коммуникации', sub: 'домен · 2 сообщения', accent: false },
              };
              const l = labels[id];
              return (
                <div
                  key={id}
                  className={'domain-label' + (l.accent ? ' domain-label--accent' : '')}
                  style={{
                    gridColumn: `span ${layout[id].cols}`,
                    gridRow: `span ${layout[id].rows}`,
                  }}
                >
                  <span className="domain-label-dot" />
                  <span className="domain-label-title">{l.title}</span>
                  <span className="domain-label-sub">{l.sub}</span>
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
                dim={focusedId && focusedId !== d.id && d.kind !== 'global'}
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
        <span>клик по <em>economic-magazine</em> или <em>ai-assistants</em> — focus</span>
      </footer>
    </div>
  );
}

// ---- State switcher -----------------------------------------------

function StateSwitcher({ state, onChange }) {
  const items = [
    { id: 'overview', label: 'overview' },
    { id: 'economic', label: 'focus · economic' },
    { id: 'ai',       label: 'focus · ai-assistants' },
  ];
  return (
    <div className="switcher" role="tablist">
      {items.map(it => (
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

// ---- Tile ---------------------------------------------------------

function Tile({ domain, span, focused, dim, register, onClick }) {
  const ref = useRef(null);
  useEffect(() => {
    register(domain.id, ref.current);
    return () => register(domain.id, null);
  }, [domain.id]);

  const clickable = domain.id === 'economic-magazine' || domain.id === 'ai-assistants';

  return (
    <div
      ref={ref}
      className={
        'tile' +
        ` tile--${domain.kind}` +
        (focused ? ' tile--focused' : '') +
        (dim ? ' tile--dim' : '') +
        (clickable ? ' tile--clickable' : '')
      }
      style={{
        gridColumn: `span ${span.cols}`,
        gridRow: `span ${span.rows}`,
      }}
      onClick={clickable ? onClick : undefined}
      data-domain={domain.id}
      data-screen-label={`domain-${domain.id}`}
    >
      <div className="tile-inner">
        <PanelFor domain={domain} focused={focused} />
      </div>
      {focused && (
        <button
          className="tile-close"
          onClick={e => { e.stopPropagation(); if (domain.id === 'economic-magazine') onClick(); else onClick(); }}
          aria-label="Сбросить фокус"
        >
          <Icon name="x" size={13} color="var(--text-secondary)" />
        </button>
      )}
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
