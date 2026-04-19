import type { Domain } from '@/types/domain';
import { Icon } from '@/components/primitives/Icon';
import { openFolder } from '@/api/client';

interface Props {
  domain: Pick<Domain, 'paths' | 'github' | 'deploys'>;
}

type Row = { icon: string; label: string; kind: 'path' | 'github' | 'deploy'; path?: string; url?: string };

export function ResourceRow({ domain }: Props) {
  const rows: Row[] = [];
  (domain.paths || []).forEach((p) => rows.push({ icon: 'folder', label: p.label, kind: 'path', path: p.path }));
  if (domain.github) rows.push({ icon: 'git-branch', label: domain.github.replace('https://', ''), kind: 'github', url: domain.github });
  (domain.deploys || []).forEach((d) => rows.push({ icon: 'arrow-up-right', label: d.label, kind: 'deploy', url: d.url }));

  const handleClick = (r: Row) => (e: React.MouseEvent) => {
    e.stopPropagation();
    if (r.kind === 'path' && r.path) {
      openFolder(r.path).catch((err) => console.error('openFolder', err));
    } else if (r.url) {
      const url = r.url.startsWith('http') ? r.url : `https://${r.url}`;
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="resources">
      {rows.map((r, i) => (
        <a key={i} className={`resource resource--${r.kind}`} onClick={handleClick(r)}>
          <Icon name={r.icon} size={11} color="var(--text-muted)" />
          <span>{r.label}</span>
        </a>
      ))}
    </div>
  );
}
