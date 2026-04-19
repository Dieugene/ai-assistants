import type { Domain } from '@/types/domain';
import { ContinuityNote } from '@/components/primitives/ContinuityNote';
import { PanelHead } from '@/components/primitives/PanelHead';

export function InfopoleSketch({ domain }: { domain: Domain }) {
  return (
    <div className="panel panel--sketch">
      <PanelHead domain={domain} extra={<span className="panel-eyebrow">{domain.subtitle}</span>} />
      <ContinuityNote>{domain.continuity}</ContinuityNote>
      <ul className="sketch-list">
        {(domain.items as string[]).map((t, i) => (
          <li key={i}>{t}</li>
        ))}
      </ul>
    </div>
  );
}
