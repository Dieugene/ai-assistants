import type { CommItem, Domain } from '@/types/domain';
import { ContinuityNote } from '@/components/primitives/ContinuityNote';
import { PanelHead } from '@/components/primitives/PanelHead';

export function CommunicationsSketch({ domain }: { domain: Domain }) {
  const items = domain.items as CommItem[];
  return (
    <div className="panel panel--sketch">
      <PanelHead domain={domain} extra={<span className="panel-eyebrow">{domain.subtitle}</span>} />
      <ContinuityNote>{domain.continuity}</ContinuityNote>
      <div className="sketch-comm">
        {items.map((m, i) => (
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
