import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { PHASE_LABEL } from "@/data/dictionaries";
import type { Artifact, Contour, Message, Phase, SseEvent } from "@/types";

export interface ToolCallState {
  id: string;
  name: string;
  status: "running" | "done";
}

export interface UseContourResult {
  contour: Contour | null;
  artifacts: Artifact[];
  messages: Message[];
  phase: Phase | null;
  loading: boolean;
  error: Error | null;
  sendMessage: (text: string) => Promise<void>;
  /** PATCH artifact data_json with optimistic merge + rollback on error */
  editField: (
    artifactId: string,
    patch: Record<string, unknown>,
  ) => Promise<void>;
  /** Send a chat message "Давайте вернёмся к фазе «<label>»." */
  sendPhaseMessage: (phase: Phase) => Promise<void>;
  /** Re-send the last user message. No-op if no previous user message. */
  retry: () => Promise<void>;
  streaming: boolean;
  streamingText: string;
  toolCalls: ToolCallState[];
  /** artifact ids updated during the current turn — consumer may highlight */
  highlightedArtifactId: string | null;
  /** set of tab values that received updates since last tab-change */
  updatedTabs: Set<string>;
  markTabSeen: (tab: string) => void;
}

/**
 * Map an artifact kind to the tab value that displays it.
 */
function artifactKindToTab(kind: Artifact["kind"]): string | null {
  switch (kind) {
    case "context":
      return "context";
    case "objective":
    case "key_result":
      return "tree";
    case "initiative":
      return "initiatives";
    case "cadence":
      return "cadence";
    default:
      return null;
  }
}

export function useContour(id: string | undefined): UseContourResult {
  const [contour, setContour] = useState<Contour | null>(null);
  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [phase, setPhase] = useState<Phase | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<Error | null>(null);

  const [streaming, setStreaming] = useState<boolean>(false);
  const [streamingText, setStreamingText] = useState<string>("");
  const [toolCalls, setToolCalls] = useState<ToolCallState[]>([]);

  const [highlightedArtifactId, setHighlightedArtifactId] = useState<
    string | null
  >(null);
  const [updatedTabs, setUpdatedTabs] = useState<Set<string>>(new Set());

  const abortRef = useRef<AbortController | null>(null);
  const streamingTextRef = useRef<string>("");
  const lastUserMessageRef = useRef<string | null>(null);

  // Initial load
  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .getContour(id)
      .then((data) => {
        if (cancelled) return;
        setContour(data.contour);
        setArtifacts(data.artifacts);
        setMessages(data.messages);
        setPhase(data.contour.phase);
      })
      .catch((e) => {
        if (cancelled) return;
        setError(e instanceof Error ? e : new Error(String(e)));
      })
      .finally(() => {
        if (cancelled) return;
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  // Cleanup any in-flight SSE on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const markTabSeen = useCallback((tab: string) => {
    setUpdatedTabs((prev) => {
      if (!prev.has(tab)) return prev;
      const next = new Set(prev);
      next.delete(tab);
      return next;
    });
  }, []);

  const handleEvent = useCallback((event: SseEvent) => {
    switch (event.type) {
      case "message_delta": {
        streamingTextRef.current += event.delta;
        setStreamingText(streamingTextRef.current);
        setStreaming(true);
        break;
      }
      case "tool_call_start": {
        setToolCalls((prev) => [
          ...prev,
          { id: event.id, name: event.name, status: "running" },
        ]);
        break;
      }
      case "tool_call_end": {
        setToolCalls((prev) =>
          prev.map((tc) =>
            tc.id === event.id ? { ...tc, status: "done" } : tc,
          ),
        );
        break;
      }
      case "artifact_upsert": {
        const incoming = event.artifact;
        setArtifacts((prev) => {
          const idx = prev.findIndex((a) => a.id === incoming.id);
          if (idx === -1) return [...prev, incoming];
          const next = [...prev];
          next[idx] = incoming;
          return next;
        });
        setHighlightedArtifactId(incoming.id);
        const tab = artifactKindToTab(incoming.kind);
        if (tab) {
          setUpdatedTabs((prev) => {
            const next = new Set(prev);
            next.add(tab);
            return next;
          });
        }
        // fade highlight after animation window
        setTimeout(() => {
          setHighlightedArtifactId((current) =>
            current === incoming.id ? null : current,
          );
        }, 1800);
        break;
      }
      case "artifact_delete": {
        setArtifacts((prev) => prev.filter((a) => a.id !== event.id));
        break;
      }
      case "phase_change": {
        setPhase(event.phase);
        setContour((prev) => (prev ? { ...prev, phase: event.phase } : prev));
        break;
      }
      case "message_saved": {
        const acc = streamingTextRef.current;
        streamingTextRef.current = "";
        setStreamingText("");
        if (acc.trim().length > 0) {
          setMessages((prev) => [
            ...prev,
            {
              id: event.message_id,
              role: "assistant",
              content: acc,
              created_at: new Date().toISOString(),
            },
          ]);
        }
        break;
      }
      case "done": {
        setStreaming(false);
        setToolCalls([]);
        // Clear any residual streamingText that wasn't finalized via message_saved
        if (streamingTextRef.current.length > 0) {
          const acc = streamingTextRef.current;
          streamingTextRef.current = "";
          setStreamingText("");
          setMessages((prev) => [
            ...prev,
            {
              id: Date.now(),
              role: "assistant",
              content: acc,
              created_at: new Date().toISOString(),
            },
          ]);
        }
        break;
      }
      case "error": {
        setError(new Error(event.message));
        setStreaming(false);
        break;
      }
    }
  }, []);

  const sendMessage = useCallback(
    async (text: string): Promise<void> => {
      if (!id) return;
      const trimmed = text.trim();
      if (!trimmed) return;

      lastUserMessageRef.current = trimmed;

      // Optimistic user message. Use negative id to avoid collision with server ids.
      const optimistic: Message = {
        id: -Date.now(),
        role: "user",
        content: trimmed,
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, optimistic]);
      setStreaming(true);
      setError(null);
      streamingTextRef.current = "";
      setStreamingText("");
      setToolCalls([]);

      const controller = new AbortController();
      abortRef.current?.abort();
      abortRef.current = controller;

      try {
        await api.sendMessageSSE(id, trimmed, controller.signal, handleEvent);
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
        setError(e instanceof Error ? e : new Error(String(e)));
        setStreaming(false);
      } finally {
        // `done` event normally clears this; this is a safety net.
        if (abortRef.current === controller) abortRef.current = null;
      }
    },
    [id, handleEvent],
  );

  const editField = useCallback(
    async (
      artifactId: string,
      patch: Record<string, unknown>,
    ): Promise<void> => {
      if (!id) return;

      // Snapshot previous state for rollback.
      let previous: Artifact | null = null;
      setArtifacts((prev) => {
        const idx = prev.findIndex((a) => a.id === artifactId);
        if (idx === -1) return prev;
        const current = prev[idx];
        if (!current) return prev;
        previous = current;
        const merged: Artifact = {
          ...current,
          data_json: { ...current.data_json, ...patch },
        };
        const next = [...prev];
        next[idx] = merged;
        return next;
      });

      try {
        const updated = await api.patchArtifact(id, artifactId, patch);
        setArtifacts((prev) => {
          const idx = prev.findIndex((a) => a.id === artifactId);
          if (idx === -1) return prev;
          const next = [...prev];
          next[idx] = updated;
          return next;
        });
      } catch (e) {
        // Rollback to pre-edit snapshot.
        if (previous) {
          const snapshot = previous;
          setArtifacts((prev) => {
            const idx = prev.findIndex((a) => a.id === artifactId);
            if (idx === -1) return prev;
            const next = [...prev];
            next[idx] = snapshot;
            return next;
          });
        }
        setError(e instanceof Error ? e : new Error(String(e)));
        throw e instanceof Error ? e : new Error(String(e));
      }
    },
    [id],
  );

  const sendPhaseMessage = useCallback(
    async (targetPhase: Phase): Promise<void> => {
      const label = PHASE_LABEL[targetPhase] ?? targetPhase;
      await sendMessage(`Давайте вернёмся к фазе «${label}».`);
    },
    [sendMessage],
  );

  const retry = useCallback(async (): Promise<void> => {
    const last = lastUserMessageRef.current;
    if (!last) return;
    setError(null);
    await sendMessage(last);
  }, [sendMessage]);

  return {
    contour,
    artifacts,
    messages,
    phase,
    loading,
    error,
    sendMessage,
    editField,
    sendPhaseMessage,
    retry,
    streaming,
    streamingText,
    toolCalls,
    highlightedArtifactId,
    updatedTabs,
    markTabSeen,
  };
}
