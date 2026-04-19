import type { ChatMessage } from '@/types/domain';

export function Msg({ m }: { m: ChatMessage }) {
  const isUser = m.role === 'user';
  return (
    <div className={'msg ' + (isUser ? 'msg--user' : 'msg--assistant')}>
      <div className="msg-role">{isUser ? 'you' : 'assistant'}</div>
      <div className="msg-bubble">{m.text}</div>
    </div>
  );
}
