import { type ReactNode, createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from "react";
import {
  AssistantRuntimeProvider,
  useLocalRuntime,
  type ChatModelAdapter,
} from "@assistant-ui/react";
import type { ThreadMessageLike } from "@assistant-ui/react";
import { api } from "@/lib/api";
import { useSourceList } from "@/lib/SourceListContext";
import type { ChatMessage } from "@/types";

/** Context for polling status — consumed by ChatThread to show indicator */
const PollingContext = createContext<{ isPolling: boolean }>({ isPolling: false });
export function usePollingStatus() { return useContext(PollingContext); }

const POLL_INTERVAL_MS = 12_000; // 12 seconds

function createModelAdapter(
  sessionId: string,
  getSourceListId: () => string | null,
): ChatModelAdapter {
  return {
    async *run({ messages, abortSignal }) {
      const lastUserMsg = [...messages].reverse().find((m) => m.role === "user");
      const content =
        lastUserMsg?.content
          ?.filter(
            (c): c is { type: "text"; text: string } => c.type === "text",
          )
          .map((c) => c.text)
          .join("\n") ?? "";

      const response = await api.sendMessageSSE(
        sessionId,
        content,
        abortSignal,
        getSourceListId(),
      );

      if (!response.ok) {
        const errBody = await response
          .json()
          .catch(() => ({ detail: "Ошибка сервера" }));
        throw new Error(errBody.detail || `HTTP ${response.status}`);
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error("No response body");
      }

      const decoder = new TextDecoder();
      let accumulated = "";
      let buffer = "";

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (line.startsWith("data: ")) {
              const data = line.slice(6);
              if (data === "[DONE]") break;
              try {
                const parsed = JSON.parse(data) as {
                  content?: string;
                  delta?: string;
                  text?: string;
                };
                const chunk =
                  parsed.delta ?? parsed.content ?? parsed.text ?? "";
                accumulated += chunk;
                yield {
                  content: [{ type: "text" as const, text: accumulated }],
                };
              } catch {
                accumulated += data;
                yield {
                  content: [{ type: "text" as const, text: accumulated }],
                };
              }
            }
          }
        }
      } finally {
        reader.releaseLock();
      }
    },
  };
}

/** Convert API messages to ThreadMessageLike format */
function toThreadMessages(messages: ChatMessage[]): ThreadMessageLike[] {
  return messages.map((m) => ({
    role: m.role as "user" | "assistant",
    content: m.content,
    id: m.id,
    createdAt: new Date(m.created_at),
  }));
}

interface MyRuntimeProviderProps {
  sessionId: string;
  children: ReactNode;
}

export function MyRuntimeProvider({
  sessionId,
  children,
}: MyRuntimeProviderProps) {
  const { sourceListId } = useSourceList();
  const sourceListIdRef = useRef(sourceListId);
  sourceListIdRef.current = sourceListId;
  const [isPolling, setIsPolling] = useState(false);

  const adapter = useMemo(
    () => createModelAdapter(sessionId, () => sourceListIdRef.current),
    [sessionId],
  );
  const runtime = useLocalRuntime(adapter);
  const lastMessageCountRef = useRef(0);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadMessages = useCallback(async () => {
    try {
      const messages = await api.getMessages(sessionId);
      const threadMessages = toThreadMessages(messages);

      // Only update if message count changed (new messages arrived from background)
      if (messages.length !== lastMessageCountRef.current) {
        lastMessageCountRef.current = messages.length;
        runtime.thread.reset(threadMessages);
      }
    } catch (err) {
      console.error("Failed to load messages:", err);
    }
  }, [sessionId, runtime]);

  // Initial load when session changes
  useEffect(() => {
    lastMessageCountRef.current = 0;
    runtime.thread.reset([]);
    void loadMessages();
  }, [sessionId, runtime, loadMessages]);

  // Polling for new messages (background search results)
  useEffect(() => {
    async function checkAndPoll() {
      try {
        const token = localStorage.getItem("token");
        const resp = await fetch(`/api/sessions/${sessionId}/status`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!resp.ok) return;
        const data = (await resp.json()) as { has_running_tasks: boolean };

        if (data.has_running_tasks) {
          setIsPolling(true);
          // Start polling if not already
          if (!pollTimerRef.current) {
            pollTimerRef.current = setInterval(() => {
              void pollForUpdates();
            }, POLL_INTERVAL_MS);
          }
        } else {
          setIsPolling(false);
          if (pollTimerRef.current) {
            // No running tasks — do one final load then stop polling
            void loadMessages();
            clearInterval(pollTimerRef.current);
            pollTimerRef.current = null;
          }
        }
      } catch {
        // ignore
      }
    }

    async function pollForUpdates() {
      await loadMessages();
      // Check if still has running tasks
      try {
        const token = localStorage.getItem("token");
        const resp = await fetch(`/api/sessions/${sessionId}/status`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!resp.ok) return;
        const data = (await resp.json()) as { has_running_tasks: boolean };
        if (!data.has_running_tasks && pollTimerRef.current) {
          clearInterval(pollTimerRef.current);
          pollTimerRef.current = null;
        }
      } catch {
        // ignore
      }
    }

    // Check status after initial load + SSE response settles
    const initialCheck = setTimeout(() => void checkAndPoll(), 3000);

    // Also check periodically in case user switches back to a session with running tasks
    const periodicCheck = setInterval(() => void checkAndPoll(), 30_000);

    return () => {
      clearTimeout(initialCheck);
      clearInterval(periodicCheck);
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, [sessionId, loadMessages]);

  return (
    <PollingContext.Provider value={{ isPolling }}>
      <AssistantRuntimeProvider runtime={runtime}>
        {children}
      </AssistantRuntimeProvider>
    </PollingContext.Provider>
  );
}
