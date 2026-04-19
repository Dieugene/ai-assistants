import type { ChatMessage, Domain } from '@/types/domain';

const BASE = ''; // proxied via Vite to localhost:8000

export async function fetchDomains(): Promise<Domain[]> {
  const r = await fetch(`${BASE}/api/domains`);
  if (!r.ok) throw new Error(`GET /api/domains failed: ${r.status}`);
  return r.json();
}

export async function fetchHistory(domainId: string): Promise<ChatMessage[]> {
  const r = await fetch(`${BASE}/api/chat/${encodeURIComponent(domainId)}/history`);
  if (!r.ok) throw new Error(`GET /api/chat/${domainId}/history failed: ${r.status}`);
  return r.json();
}

export async function openFolder(path: string): Promise<void> {
  const r = await fetch(`${BASE}/api/shell/open-folder`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path }),
  });
  if (!r.ok) {
    const body = await r.text();
    throw new Error(`open-folder failed: ${r.status} ${body}`);
  }
}

export type ChatStreamEvent =
  | { type: 'text_delta'; content: string }
  | { type: 'done' }
  | { type: 'error'; message: string };

/**
 * Stream chat from the backend SSE endpoint.
 * Returns a cancel function.
 */
export function streamChat(
  domainId: string,
  messages: ChatMessage[],
  onEvent: (e: ChatStreamEvent) => void,
): () => void {
  const controller = new AbortController();
  (async () => {
    try {
      const r = await fetch(`${BASE}/api/chat/${domainId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages }),
        signal: controller.signal,
      });
      if (!r.ok || !r.body) {
        onEvent({ type: 'error', message: `HTTP ${r.status}` });
        return;
      }
      const reader = r.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        // SSE events are separated by a blank line (two consecutive newlines)
        const events = buf.split('\n\n');
        buf = events.pop() ?? '';
        for (const ev of events) {
          const lines = ev.split('\n');
          let type = 'message';
          let data = '';
          for (const l of lines) {
            if (l.startsWith('event: ')) type = l.slice(7).trim();
            else if (l.startsWith('data: ')) data += l.slice(6);
          }
          if (!data) continue;
          try {
            const payload = JSON.parse(data);
            if (type === 'text_delta') onEvent({ type: 'text_delta', content: payload.content });
            else if (type === 'done') onEvent({ type: 'done' });
            else if (type === 'error') onEvent({ type: 'error', message: payload.message ?? 'error' });
          } catch {
            // ignore malformed frame
          }
        }
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') {
        onEvent({ type: 'error', message: (e as Error).message });
      }
    }
  })();
  return () => controller.abort();
}
