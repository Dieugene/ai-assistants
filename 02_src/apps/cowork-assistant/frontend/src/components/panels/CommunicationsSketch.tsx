import type { ChatMessage, CommItem, Domain } from '@/types/domain';
import { ContinuityNote } from '@/components/primitives/ContinuityNote';
import { PanelHead } from '@/components/primitives/PanelHead';
import { FocusChat } from '@/components/chat/FocusChat';
import { scopeChipFor } from '@/utils/layout';

interface Props {
  domain: Domain;
  focused: boolean;
  messages: ChatMessage[];
  streaming: boolean;
  onSend: (text: string) => void;
  onExpand?: () => void;
}

export function CommunicationsSketch({ domain, focused, messages, streaming, onSend, onExpand }: Props) {
  const items = domain.items as CommItem[];
  const head = (
    <PanelHead
      domain={domain}
      extra={<span className="panel-eyebrow">{domain.subtitle}</span>}
      onExpand={focused ? onExpand : undefined}
    />
  );
  const comms = (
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
  );
  if (focused) {
    return (
      <div className="panel panel--sketch">
        {head}
        <div className="panel-focused-grid">
          <div className="focused-chat-col">
            <FocusChat
              messages={messages}
              streaming={streaming}
              onSend={onSend}
              placeholder="что в фокусе?"
              scopeChip={scopeChipFor(domain)}
            />
          </div>
          <div className="focused-meta-col">
            <ContinuityNote>{domain.continuity}</ContinuityNote>
            {comms}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="panel panel--sketch">
      {head}
      <ContinuityNote>{domain.continuity}</ContinuityNote>
      {comms}
    </div>
  );
}
