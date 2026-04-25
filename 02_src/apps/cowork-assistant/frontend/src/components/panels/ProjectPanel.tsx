import type { ChatMessage, Domain } from '@/types/domain';
import { ContinuityNote } from '@/components/primitives/ContinuityNote';
import { MicroInput } from '@/components/primitives/MicroInput';
import { PanelHead } from '@/components/primitives/PanelHead';
import { ResourceRow } from '@/components/primitives/ResourceRow';
import { SessionButtons } from '@/components/primitives/SessionButtons';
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

export function ProjectPanel({ domain, focused, messages, streaming, onSend, onExpand }: Props) {
  const scopeChip = scopeChipFor(domain);
  return (
    <div className="panel panel--project" data-stale={domain.stale ? '1' : '0'}>
      <PanelHead domain={domain} onExpand={focused ? onExpand : undefined} />
      {focused ? (
        <div className="panel-focused-grid">
          <div className="focused-chat-col">
            <FocusChat
              messages={messages}
              streaming={streaming}
              onSend={onSend}
              placeholder="чем занимаемся?"
              scopeChip={scopeChip}
            />
          </div>
          <div className="focused-meta-col">
            <ContinuityNote>{domain.continuity}</ContinuityNote>
            <ResourceRow domain={domain} />
            <SessionButtons sessions={domain.sessions} />
          </div>
        </div>
      ) : (
        <>
          <ContinuityNote>{domain.continuity}</ContinuityNote>
          <div className="panel-body">
            <ResourceRow domain={domain} />
            <SessionButtons sessions={domain.sessions} />
          </div>
          <MicroInput placeholder={`сказать ${domain.name}…`} onSend={onSend} />
        </>
      )}
    </div>
  );
}
