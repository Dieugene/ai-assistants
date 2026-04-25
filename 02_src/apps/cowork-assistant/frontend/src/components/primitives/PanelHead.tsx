import type { Domain } from '@/types/domain';
import { Icon } from '@/components/primitives/Icon';

interface Props {
  domain: Pick<Domain, 'name' | 'kind' | 'stale'>;
  extra?: React.ReactNode;
  onExpand?: () => void;
}

export function PanelHead({ domain, extra, onExpand }: Props) {
  const italic = domain.kind === 'group' || domain.kind === 'global';
  return (
    <div className="panel-head">
      <div className="panel-title">
        {domain.kind === 'global' ? (
          <>
            <em>Global</em> Assistant
          </>
        ) : italic ? (
          <em>{domain.name}</em>
        ) : (
          domain.name
        )}
      </div>
      {extra}
      {domain.stale && <span className="panel-stale-chip">stale · 8 недель</span>}
      {onExpand && (
        <button
          className="panel-expand-btn"
          onClick={(e) => {
            e.stopPropagation();
            onExpand();
          }}
          aria-label="Раскрыть на весь экран"
          title="Раскрыть"
        >
          <Icon name="arrow-up-right" size={14} color="var(--text-muted)" />
        </button>
      )}
    </div>
  );
}
