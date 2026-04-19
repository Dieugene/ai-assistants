import type { ChatMessage, Domain } from '@/types/domain';
import { ContinuityNote } from '@/components/primitives/ContinuityNote';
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

export function ProjectPanel({ domain, focused, messages, streaming, onSend }: Props) {
  return (
    <div className="panel panel--project" data-stale={domain.stale ? '1' : '0'}>
      <PanelHead domain={domain} />
      <ContinuityNote>{domain.continuity}</ContinuityNote>
      <div className="panel-body">
        <ResourceRow domain={domain} />
        <SessionButtons sessions={domain.sessions} />
      </div>
      {focused ? (
        <FocusChat
          messages={messages}
          streaming={streaming}
          onSend={onSend}
          placeholder={`спросить у ${domain.name}…`}
        />
      ) : (
        <MicroInput placeholder={`сказать ${domain.name}…`} onSend={onSend} />
      )}
    </div>
  );
}
