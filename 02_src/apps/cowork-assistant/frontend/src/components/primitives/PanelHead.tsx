import type { Domain } from '@/types/domain';

interface Props {
  domain: Pick<Domain, 'name' | 'kind' | 'stale'>;
  extra?: React.ReactNode;
}

export function PanelHead({ domain, extra }: Props) {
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
    </div>
  );
}
