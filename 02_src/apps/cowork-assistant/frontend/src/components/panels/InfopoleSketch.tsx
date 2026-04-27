import type { ChatMessage, Domain } from '@/types/domain';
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

export function InfopoleSketch({ domain, focused, messages, streaming, onSend, onExpand }: Props) {
  const items = domain.items as string[];
  const head = (
    <PanelHead
      domain={domain}
      extra={<span className="panel-eyebrow">{domain.subtitle}</span>}
      onExpand={focused ? onExpand : undefined}
    />
  );
  const list = (
    <ul className="sketch-list">
      {items.map((t, i) => (
        <li key={i}>{t}</li>
      ))}
    </ul>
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
            {list}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="panel panel--sketch">
      {head}
      <ContinuityNote>{domain.continuity}</ContinuityNote>
      {list}
    </div>
  );
}
