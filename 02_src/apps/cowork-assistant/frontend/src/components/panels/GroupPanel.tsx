import type { ChatMessage, Domain, SubDomain } from '@/types/domain';
import { ContinuityNote } from '@/components/primitives/ContinuityNote';
import { Icon } from '@/components/primitives/Icon';
import { MicroInput } from '@/components/primitives/MicroInput';
import { PanelHead } from '@/components/primitives/PanelHead';
import { ResourceRow } from '@/components/primitives/ResourceRow';
import { SessionButtons } from '@/components/primitives/SessionButtons';
import { FocusChat } from '@/components/chat/FocusChat';

interface Props {
  domain: Domain;
  focused: boolean;
  messages: ChatMessage[];
  streaming: boolean;
  onSend: (text: string) => void;
}

export function GroupPanel({ domain, focused, messages, streaming, onSend }: Props) {
  return (
    <div className="panel panel--group">
      <PanelHead domain={domain} extra={<span className="panel-eyebrow">domain group · {domain.children.length} sub</span>} />
      <ContinuityNote>{domain.continuity}</ContinuityNote>
      {focused && (
        <div className="panel-body">
          <ResourceRow domain={domain} />
          <SessionButtons shared={domain.sessionShared ?? null} />
        </div>
      )}
      <div className="sub-grid" data-focused={focused ? '1' : '0'}>
        {domain.children.map((ch) => (
          <MiniProject key={ch.id} sub={ch} expanded={focused} />
        ))}
      </div>
      {!focused && (
        <div className="panel-body panel-body--tight">
          <SessionButtons shared={domain.sessionShared ?? null} />
        </div>
      )}
      {focused ? (
        <FocusChat messages={messages} streaming={streaming} onSend={onSend} placeholder={`спросить у ${domain.name}…`} />
      ) : (
        <MicroInput placeholder={`сказать ${domain.name}…`} onSend={onSend} />
      )}
    </div>
  );
}

function MiniProject({ sub, expanded }: { sub: SubDomain; expanded: boolean }) {
  return (
    <div className={'mini ' + (expanded ? 'mini--expanded' : '')} onClick={(e) => e.stopPropagation()}>
      <div className="mini-head">
        <div className="mini-name">{sub.name}</div>
        {sub.session && (
          <span className="mini-session">
            <Icon name="terminal-window" size={9} color="var(--accent)" />
            {sub.session}
          </span>
        )}
      </div>
      {expanded && (
        <>
          <div className="mini-continuity">{sub.continuity}</div>
          <div className="mini-meta">
            {sub.branch && (
              <span>
                <Icon name="git-branch" size={9} color="var(--text-muted)" /> {sub.branch}
              </span>
            )}
            {sub.paths[0] && <span className="mini-path">{sub.paths[0].label}</span>}
          </div>
        </>
      )}
    </div>
  );
}
