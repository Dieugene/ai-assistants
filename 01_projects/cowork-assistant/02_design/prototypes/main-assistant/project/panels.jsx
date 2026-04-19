// Panel components — v2 model. One component per domain kind.
// All panels use container queries so their internal density reacts to the panel's own size.

function Icon({ name, size = 14, color = 'currentColor', style = {} }) {
  return (
    <span
      aria-hidden
      style={{
        display: 'inline-block', width: size, height: size,
        WebkitMaskImage: `url(assets/icons/${name}.svg)`,
        maskImage: `url(assets/icons/${name}.svg)`,
        WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat',
        WebkitMaskSize: 'contain', maskSize: 'contain',
        WebkitMaskPosition: 'center', maskPosition: 'center',
        background: color, flexShrink: 0, ...style,
      }}
    />
  );
}

function StatusDot({ color = 'var(--sage)', size = 6 }) {
  return <span style={{ width: size, height: size, borderRadius: 999, background: color, flexShrink: 0, display: 'inline-block' }} />;
}

// --- Panel chrome --------------------------------------------------

function PanelHead({ domain, extra }) {
  const italic = domain.kind === 'group' || domain.kind === 'global';
  return (
    <div className="panel-head">
      <div className="panel-title">
        {domain.kind === 'global'
          ? <><em>Global</em> Assistant</>
          : italic
            ? <em>{domain.name}</em>
            : domain.name}
      </div>
      {extra}
      {domain.stale && <span className="panel-stale-chip">stale · 8 недель</span>}
    </div>
  );
}

function ContinuityNote({ children }) {
  return (
    <div className="continuity">
      <span className="continuity-mark" />
      <div className="continuity-text">{children}</div>
    </div>
  );
}

function MicroInput({ placeholder }) {
  const [v, setV] = React.useState('');
  return (
    <div className="micro-input" onClick={e => e.stopPropagation()}>
      <input
        value={v}
        onChange={e => setV(e.target.value)}
        placeholder={placeholder}
      />
      <button className="micro-send" disabled={!v.trim()} aria-label="send">
        <Icon name="paper-plane-tilt" size={11} color="currentColor" />
      </button>
    </div>
  );
}

function ResourceRow({ domain }) {
  const rows = [];
  (domain.paths || []).forEach(p => {
    rows.push({ icon: 'folder', label: p.label, kind: 'path' });
  });
  if (domain.github) rows.push({ icon: 'git-branch', label: domain.github.replace('https://', ''), kind: 'github' });
  (domain.deploys || []).forEach(d => {
    rows.push({ icon: 'arrow-up-right', label: d.label, kind: 'deploy' });
  });
  return (
    <div className="resources">
      {rows.map((r, i) => (
        <a key={i} className={`resource resource--${r.kind}`} onClick={e => e.stopPropagation()}>
          <Icon name={r.icon} size={11} color="var(--text-muted)" />
          <span>{r.label}</span>
        </a>
      ))}
    </div>
  );
}

function SessionButtons({ sessions, shared }) {
  if (!sessions && !shared) return null;
  return (
    <div className="sessions-row">
      {(sessions || []).map(s => (
        <button key={s} className="session-btn" onClick={e => e.stopPropagation()}>
          <Icon name="terminal-window" size={11} color="var(--accent)" />
          <span>{s}</span>
        </button>
      ))}
      {shared && (
        <button className="session-btn session-btn--shared" onClick={e => e.stopPropagation()}>
          <Icon name="sparkle" size={11} color="var(--sage)" />
          <span>{shared}</span>
          <span className="session-btn-sub">общая</span>
        </button>
      )}
    </div>
  );
}

// --- Project (simple) ---------------------------------------------

function ProjectPanel({ domain, focused }) {
  return (
    <div className="panel panel--project" data-stale={domain.stale ? '1' : '0'}>
      <PanelHead domain={domain} />
      <ContinuityNote>{domain.continuity}</ContinuityNote>
      <div className="panel-body">
        <ResourceRow domain={domain} />
        <SessionButtons sessions={domain.sessions} />
      </div>
      {focused
        ? <ProjectFocusChat domain={domain} />
        : <MicroInput placeholder={`сказать ${domain.name}…`} />
      }
    </div>
  );
}

function ProjectFocusChat({ domain }) {
  // Small inline chat used when a simple project is focused
  const msgs = [
    { role: 'assistant', text: `Помню, на чём остановились в ${domain.name}. Что дальше?` },
    { role: 'user', text: 'посмотри, что там с коммитом API spec' },
    { role: 'assistant', text: 'Коммит 2edd6d9. После него не было правок — висит backlog.txt и tmp/. Разобрать сейчас?' },
  ];
  return (
    <div className="focus-chat" onClick={e => e.stopPropagation()}>
      <div className="focus-chat-scroll">
        {msgs.map((m, i) => <Msg key={i} m={m} />)}
      </div>
      <ChatInput placeholder={`спросить у ${domain.name}…`} />
    </div>
  );
}

// --- Project group (ai-assistants) --------------------------------

function GroupPanel({ domain, focused }) {
  return (
    <div className="panel panel--group">
      <PanelHead domain={domain} extra={<span className="panel-eyebrow">domain group · {domain.children.length} sub</span>} />
      <ContinuityNote>{domain.continuity}</ContinuityNote>
      {focused && (
        <div className="panel-body">
          <ResourceRow domain={domain} />
          <SessionButtons shared={domain.sessionShared} />
        </div>
      )}
      <div className="sub-grid" data-focused={focused ? '1' : '0'}>
        {domain.children.map(ch => (
          <MiniProject key={ch.id} sub={ch} expanded={focused} />
        ))}
      </div>
      {!focused && (
        <div className="panel-body panel-body--tight">
          <SessionButtons shared={domain.sessionShared} />
        </div>
      )}
      {focused
        ? <GroupFocusChat domain={domain} />
        : <MicroInput placeholder="сказать ai-assistants…" />
      }
    </div>
  );
}

function MiniProject({ sub, expanded }) {
  return (
    <div className={'mini ' + (expanded ? 'mini--expanded' : '')} onClick={e => e.stopPropagation()}>
      <div className="mini-head">
        <div className="mini-name">{sub.name}</div>
        {sub.session && <span className="mini-session">
          <Icon name="terminal-window" size={9} color="var(--accent)" />
          {sub.session}
        </span>}
      </div>
      {expanded && (
        <>
          <div className="mini-continuity">{sub.continuity}</div>
          <div className="mini-meta">
            <span><Icon name="git-branch" size={9} color="var(--text-muted)" /> {sub.branch}</span>
            {sub.paths && sub.paths[0] && <span className="mini-path">{sub.paths[0]}</span>}
          </div>
        </>
      )}
    </div>
  );
}

function GroupFocusChat({ domain }) {
  return (
    <div className="focus-chat" onClick={e => e.stopPropagation()}>
      <div className="focus-chat-scroll">
        {domain.chat.map((m, i) => <Msg key={i} m={m} />)}
      </div>
      <ChatInput placeholder={`спросить у ${domain.name}…`} />
    </div>
  );
}

// --- Global Assistant ---------------------------------------------

function GlobalAssistantPanel({ domain, focused }) {
  const msgs = domain.chat || [];
  const shown = focused ? msgs : msgs.slice(-2);
  return (
    <div className="panel panel--global">
      <PanelHead domain={domain} extra={<span className="panel-eyebrow">home assistant</span>} />
      <ContinuityNote>{domain.continuity}</ContinuityNote>
      <div className="global-chat-scroll" onClick={e => e.stopPropagation()}>
        {shown.map((m, i) => <Msg key={i} m={m} />)}
      </div>
      <div className="global-footer" onClick={e => e.stopPropagation()}>
        <button className="quiet-btn">
          <Icon name="plus" size={11} color="var(--accent)" />
          <span>новый проект</span>
        </button>
        <span className="quiet-sep" />
        <span className="quiet-meta">1 активная сессия · cowork-design</span>
      </div>
      <ChatInput placeholder="что в фокусе?" big />
    </div>
  );
}

// --- Sketch panels (optional companions) --------------------------

function InfopoleSketch({ domain }) {
  return (
    <div className="panel panel--sketch">
      <PanelHead domain={domain} extra={<span className="panel-eyebrow">{domain.subtitle}</span>} />
      <ContinuityNote>{domain.continuity}</ContinuityNote>
      <ul className="sketch-list">
        {domain.items.map((t, i) => <li key={i}>{t}</li>)}
      </ul>
    </div>
  );
}

function CommunicationsSketch({ domain }) {
  return (
    <div className="panel panel--sketch">
      <PanelHead domain={domain} extra={<span className="panel-eyebrow">{domain.subtitle}</span>} />
      <ContinuityNote>{domain.continuity}</ContinuityNote>
      <div className="sketch-comm">
        {domain.items.map((m, i) => (
          <div key={i} className="comm-row">
            <div className="comm-meta">
              <span className="comm-channel">{m.channel}</span>
              <span className="comm-who">{m.who}</span>
            </div>
            <div className="comm-gist">{m.gist}</div>
            <div className="comm-match">→ {m.match}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// --- Chat primitives ----------------------------------------------

function Msg({ m }) {
  const isUser = m.role === 'user';
  return (
    <div className={'msg ' + (isUser ? 'msg--user' : 'msg--assistant')}>
      <div className="msg-role">{isUser ? 'you' : 'assistant'}</div>
      <div className="msg-bubble">{m.text}</div>
    </div>
  );
}

function ChatInput({ placeholder, big }) {
  const [v, setV] = React.useState('');
  return (
    <div className={'chat-input ' + (big ? 'chat-input--big' : '')}>
      <textarea
        value={v}
        onChange={e => setV(e.target.value)}
        placeholder={placeholder}
        rows={big ? 2 : 1}
      />
      <button disabled={!v.trim()} aria-label="send">
        <Icon name="paper-plane-tilt" size={12} color="currentColor" />
      </button>
    </div>
  );
}

// --- Dispatcher ----------------------------------------------------

function PanelFor({ domain, focused }) {
  switch (domain.kind) {
    case 'global':  return <GlobalAssistantPanel domain={domain} focused={focused} />;
    case 'group':   return <GroupPanel domain={domain} focused={focused} />;
    case 'project': return <ProjectPanel domain={domain} focused={focused} />;
    case 'sketch':
      return domain.id === 'infopole'
        ? <InfopoleSketch domain={domain} />
        : <CommunicationsSketch domain={domain} />;
    default: return null;
  }
}

Object.assign(window, {
  Icon, StatusDot, PanelFor,
  ProjectPanel, GroupPanel, GlobalAssistantPanel,
  InfopoleSketch, CommunicationsSketch,
});
