import { Icon } from '@/components/primitives/Icon';

interface Props {
  sessions?: string[];
  shared?: string | null;
}

export function SessionButtons({ sessions, shared }: Props) {
  if (!sessions?.length && !shared) return null;
  return (
    <div className="sessions-row">
      {(sessions || []).map((s) => (
        <button key={s} className="session-btn" onClick={(e) => e.stopPropagation()} title="session launcher — coming soon">
          <Icon name="terminal-window" size={11} color="var(--accent)" />
          <span>{s}</span>
        </button>
      ))}
      {shared && (
        <button className="session-btn session-btn--shared" onClick={(e) => e.stopPropagation()} title="session launcher — coming soon">
          <Icon name="sparkle" size={11} color="var(--sage)" />
          <span>{shared}</span>
          <span className="session-btn-sub">общая</span>
        </button>
      )}
    </div>
  );
}
