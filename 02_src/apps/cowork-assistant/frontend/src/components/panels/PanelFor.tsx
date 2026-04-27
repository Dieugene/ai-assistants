import type { ChatMessage, Domain } from '@/types/domain';
import { GlobalAssistantPanel } from './GlobalAssistantPanel';
import { GroupPanel } from './GroupPanel';
import { ProjectPanel } from './ProjectPanel';
import { InfopoleSketch } from './InfopoleSketch';
import { CommunicationsSketch } from './CommunicationsSketch';

interface Props {
  domain: Domain;
  focused: boolean;
  messages: ChatMessage[];
  streaming: boolean;
  onSend: (text: string) => void;
  onExpand?: () => void;
}

export function PanelFor({ domain, focused, messages, streaming, onSend, onExpand }: Props) {
  switch (domain.kind) {
    case 'global':
      return <GlobalAssistantPanel domain={domain} focused={focused} messages={messages} streaming={streaming} onSend={onSend} onExpand={onExpand} />;
    case 'group':
      return <GroupPanel domain={domain} focused={focused} messages={messages} streaming={streaming} onSend={onSend} onExpand={onExpand} />;
    case 'project':
      return <ProjectPanel domain={domain} focused={focused} messages={messages} streaming={streaming} onSend={onSend} onExpand={onExpand} />;
    case 'sketch':
      return domain.id === 'infopole'
        ? <InfopoleSketch domain={domain} focused={focused} messages={messages} streaming={streaming} onSend={onSend} onExpand={onExpand} />
        : <CommunicationsSketch domain={domain} focused={focused} messages={messages} streaming={streaming} onSend={onSend} onExpand={onExpand} />;
    default:
      return null;
  }
}
