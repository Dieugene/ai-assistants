import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChatMessage } from '@/types/domain';
import { streamChat } from '@/api/client';

const KEY = (id: string) => `cowork.chat.${id}`;

function loadHistory(id: string): ChatMessage[] {
  try {
    const raw = localStorage.getItem(KEY(id));
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function saveHistory(id: string, msgs: ChatMessage[]) {
  try {
    localStorage.setItem(KEY(id), JSON.stringify(msgs));
  } catch {
    // quota / storage disabled — silently ignore
  }
}

export function useDomainChat(domainId: string) {
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadHistory(domainId));
  const [streaming, setStreaming] = useState(false);
  const cancelRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    setMessages(loadHistory(domainId));
  }, [domainId]);

  useEffect(() => {
    saveHistory(domainId, messages);
  }, [domainId, messages]);

  const send = useCallback(
    (text: string) => {
      if (streaming) return;
      const userMsg: ChatMessage = { role: 'user', text, ts: Date.now() };
      const assistantMsg: ChatMessage = { role: 'assistant', text: '', ts: Date.now() };
      setMessages((prev) => [...prev, userMsg, assistantMsg]);
      setStreaming(true);

      const msgsForServer = [...messages, userMsg];
      cancelRef.current = streamChat(domainId, msgsForServer, (e) => {
        if (e.type === 'text_delta') {
          setMessages((prev) => {
            const copy = [...prev];
            const last = copy[copy.length - 1];
            if (last && last.role === 'assistant') {
              copy[copy.length - 1] = { ...last, text: last.text + e.content };
            }
            return copy;
          });
        } else if (e.type === 'done') {
          setStreaming(false);
          cancelRef.current = null;
        } else if (e.type === 'error') {
          setMessages((prev) => {
            const copy = [...prev];
            const last = copy[copy.length - 1];
            if (last && last.role === 'assistant') {
              copy[copy.length - 1] = { ...last, text: (last.text ? last.text + '\n\n' : '') + `⚠️ ${e.message}` };
            }
            return copy;
          });
          setStreaming(false);
          cancelRef.current = null;
        }
      });
    },
    [domainId, messages, streaming],
  );

  useEffect(() => () => cancelRef.current?.(), []);

  return { messages, streaming, send };
}
