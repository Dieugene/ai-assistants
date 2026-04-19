import { useEffect, useRef } from 'react';
import type { ChatMessage } from '@/types/domain';
import { ChatInput } from './ChatInput';
import { Msg } from './Msg';

interface Props {
  messages: ChatMessage[];
  streaming: boolean;
  onSend: (text: string) => void;
  placeholder: string;
}

export function FocusChat({ messages, streaming, onSend, placeholder }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);
  return (
    <div className="focus-chat" onClick={(e) => e.stopPropagation()}>
      <div className="focus-chat-scroll" ref={scrollRef}>
        {messages.map((m, i) => (
          <Msg key={i} m={m} />
        ))}
      </div>
      <ChatInput placeholder={placeholder} disabled={streaming} onSend={onSend} />
    </div>
  );
}
