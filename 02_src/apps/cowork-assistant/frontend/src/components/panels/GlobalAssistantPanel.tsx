import { useEffect, useRef } from 'react';
import type { ChatMessage, Domain } from '@/types/domain';
import { ContinuityNote } from '@/components/primitives/ContinuityNote';
import { Icon } from '@/components/primitives/Icon';
import { PanelHead } from '@/components/primitives/PanelHead';
import { ChatInput } from '@/components/chat/ChatInput';
import { Msg } from '@/components/chat/Msg';

interface Props {
  domain: Domain;
  focused: boolean;
  messages: ChatMessage[];
  streaming: boolean;
  onSend: (text: string) => void;
  onExpand?: () => void;
}

export function GlobalAssistantPanel({ domain, focused, messages, streaming, onSend, onExpand }: Props) {
  const shown = focused ? messages : messages.slice(-2);
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);
  return (
    <div className="panel panel--global">
      <PanelHead
        domain={domain}
        extra={<span className="panel-eyebrow">home assistant</span>}
        onExpand={focused ? onExpand : undefined}
      />
      <ContinuityNote>{domain.continuity}</ContinuityNote>
      <div className="global-chat-scroll" ref={scrollRef} onClick={(e) => e.stopPropagation()}>
        {shown.map((m, i) => (
          <Msg key={i} m={m} />
        ))}
      </div>
      <div className="global-footer" onClick={(e) => e.stopPropagation()}>
        <button className="quiet-btn" title="новый проект — coming soon">
          <Icon name="plus" size={11} color="var(--accent)" />
          <span>новый проект</span>
        </button>
        <span className="quiet-sep" />
        <span className="quiet-meta">локально · z.ai</span>
      </div>
      <ChatInput placeholder="что в фокусе?" big disabled={streaming} onSend={onSend} />
    </div>
  );
}
