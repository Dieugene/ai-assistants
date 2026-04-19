import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Message } from "@/types";
import type { ToolCallState } from "@/hooks/useContour";
import { Avatar } from "./primitives";

const TOOL_LABELS: Record<string, string> = {
  set_context: "собираю контекст",
  upsert_objective: "формулирую Objective",
  upsert_key_result: "формулирую Key Result",
  upsert_initiative: "добавляю инициативу",
  upsert_cadence: "оформляю каденцию",
  set_phase: "переключаю фазу",
  delete_artifact: "удаляю артефакт",
  add_annotation: "записываю аннотацию",
};

function toolLabel(name: string): string {
  return TOOL_LABELS[name] ?? name;
}

export interface ChatPaneProps {
  messages: Message[];
  streamingText: string;
  toolCalls: ToolCallState[];
  streaming: boolean;
  onSend: (text: string) => void;
  disabled?: boolean;
  /** Hint shown inside the typing indicator while the assistant composes. */
  typingHint?: string;
  /** If set, show a red error plate with a "Повторить" button. */
  retryError?: string | null;
  /** Called when the user clicks "Повторить". */
  onRetry?: () => void;
}

export function ChatPane({
  messages,
  streamingText,
  toolCalls,
  streaming,
  onSend,
  disabled = false,
  typingHint = "формулирует ответ…",
  retryError = null,
  onRetry,
}: ChatPaneProps) {
  const [draft, setDraft] = useState<string>("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, streamingText, toolCalls, streaming]);

  const submit = (): void => {
    const t = draft.trim();
    if (!t) return;
    if (disabled) return;
    onSend(t);
    setDraft("");
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  const visibleMessages = messages.filter(
    (m) =>
      (m.role === "user" || m.role === "assistant") &&
      m.content.trim().length > 0,
  );

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        background: "var(--bg-app)",
        minHeight: 0,
      }}
    >
      <div
        ref={scrollRef}
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "24px 28px 16px",
          display: "flex",
          flexDirection: "column",
          gap: 16,
          minHeight: 0,
        }}
      >
        {visibleMessages.length === 0 && !streaming && (
          <EmptyHint />
        )}
        {visibleMessages.map((m) => (
          <MessageBubble key={m.id} message={m} />
        ))}
        {streamingText && (
          <StreamingBubble text={streamingText} />
        )}
        {streaming && toolCalls.length > 0 && (
          <ToolCallsIndicator toolCalls={toolCalls} />
        )}
        {streaming && !streamingText && toolCalls.length === 0 && (
          <TypingIndicator hint={typingHint} />
        )}
        {retryError && !streaming && (
          <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
            <div style={{ width: 28, flexShrink: 0 }} />
            <div
              style={{
                flex: 1,
                background: "var(--status-risk-bg)",
                color: "var(--status-risk-fg)",
                padding: "12px 14px",
                borderRadius: 10,
                fontSize: 13.5,
                lineHeight: "20px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
              }}
            >
              <span>Не удалось получить ответ от ассистента — {retryError}.</span>
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  style={{
                    background: "transparent",
                    border: "1px solid var(--status-risk-fg)",
                    padding: "4px 10px",
                    borderRadius: 6,
                    color: "var(--status-risk-fg)",
                    fontSize: 12.5,
                    fontFamily: "inherit",
                    cursor: "pointer",
                    fontWeight: 500,
                    flexShrink: 0,
                  }}
                >
                  Повторить
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <div
        style={{
          borderTop: "1px solid var(--border-default)",
          padding: "14px 20px 18px",
          background: "var(--bg-surface)",
        }}
      >
        <div
          style={{
            display: "flex",
            gap: 10,
            alignItems: "flex-end",
            background: "var(--neutral-0)",
            border: "1px solid var(--border-default)",
            borderRadius: "var(--radius-lg)",
            padding: "10px 12px 10px 14px",
          }}
        >
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Напишите сообщение — например, «сформулируй второй Objective»…"
            rows={1}
            disabled={disabled}
            style={{
              flex: 1,
              border: "none",
              outline: "none",
              resize: "none",
              fontFamily: "inherit",
              fontSize: 15,
              lineHeight: "22px",
              color: "var(--fg-1)",
              background: "transparent",
              padding: "2px 0",
              minHeight: 22,
              maxHeight: 140,
            }}
          />
          <button
            type="button"
            onClick={submit}
            disabled={!draft.trim() || disabled}
            style={{
              background:
                draft.trim() && !disabled
                  ? "var(--primary-500)"
                  : "var(--neutral-200)",
              color: "#fff",
              border: "none",
              padding: "8px 14px",
              borderRadius: "var(--radius-md)",
              cursor: draft.trim() && !disabled ? "pointer" : "not-allowed",
              fontSize: 13,
              fontWeight: 500,
              fontFamily: "inherit",
              transition: "background var(--dur-fast) var(--ease-out)",
            }}
          >
            Отправить
          </button>
        </div>
        <div
          style={{
            marginTop: 8,
            fontSize: 11.5,
            color: "var(--fg-muted)",
          }}
        >
          Cadence предлагает формулировки. Ответственность за OKR остаётся за
          вами.
        </div>
      </div>
    </div>
  );
}

function EmptyHint() {
  return (
    <div
      style={{
        alignSelf: "center",
        marginTop: 32,
        maxWidth: 420,
        textAlign: "center",
        color: "var(--fg-3)",
        fontSize: 14,
        lineHeight: "22px",
      }}
    >
      Опишите команду и ключевую задачу на горизонт. Cadence возьмёт это за
      точку старта.
    </div>
  );
}

function MessageBubble({ message }: { message: Message }) {
  const isAssistant = message.role === "assistant";
  return (
    <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
      {isAssistant ? (
        <Avatar glyph="C" size={28} />
      ) : (
        <div style={{ width: 28, flexShrink: 0 }} />
      )}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontSize: 11,
            color: "var(--fg-3)",
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            fontWeight: 600,
            marginBottom: 6,
          }}
        >
          {isAssistant ? "Cadence · assistant" : "Вы"}
        </div>
        <div
          style={{
            padding: "14px 16px",
            borderRadius: 10,
            fontSize: 15,
            lineHeight: "22px",
            color: "var(--fg-1)",
            background: isAssistant
              ? "var(--bg-tinted)"
              : "var(--bg-subtle)",
            whiteSpace: "pre-wrap",
            overflowWrap: "anywhere",
          }}
        >
          {isAssistant ? (
            <div className="markdown-body">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {message.content}
              </ReactMarkdown>
            </div>
          ) : (
            message.content
          )}
        </div>
      </div>
    </div>
  );
}

function StreamingBubble({ text }: { text: string }) {
  return (
    <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
      <Avatar glyph="C" size={28} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontSize: 11,
            color: "var(--fg-3)",
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            fontWeight: 600,
            marginBottom: 6,
          }}
        >
          Cadence · assistant
        </div>
        <div
          style={{
            padding: "14px 16px",
            borderRadius: 10,
            fontSize: 15,
            lineHeight: "22px",
            color: "var(--fg-1)",
            background: "var(--bg-tinted)",
            whiteSpace: "pre-wrap",
            overflowWrap: "anywhere",
          }}
        >
          <div className="markdown-body">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
          </div>
          <span
            style={{
              display: "inline-block",
              width: 8,
              height: 14,
              marginLeft: 2,
              background: "var(--primary-500)",
              verticalAlign: "middle",
              animation: "dotPulse 1.2s var(--ease-in-out) infinite",
            }}
          />
        </div>
      </div>
    </div>
  );
}

function ToolCallsIndicator({ toolCalls }: { toolCalls: ToolCallState[] }) {
  return (
    <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
      <Avatar glyph="C" size={28} />
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          gap: 6,
        }}
      >
        {toolCalls.map((tc) => (
          <div
            key={tc.id}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 10,
              padding: "6px 10px",
              background: "var(--bg-tinted)",
              borderRadius: 6,
              fontSize: 13,
              color: "var(--fg-2)",
              alignSelf: "flex-start",
            }}
          >
            <span
              style={{
                width: tc.status === "running" ? 24 : 8,
                height: tc.status === "running" ? 2 : 8,
                borderRadius: tc.status === "running" ? 2 : 999,
                background:
                  tc.status === "done"
                    ? "var(--status-done-fg)"
                    : "var(--primary-500)",
                animation:
                  tc.status === "running"
                    ? "pulse 1.4s var(--ease-in-out) infinite"
                    : undefined,
                display: "inline-block",
              }}
            />
            <span>
              {tc.status === "done" ? "✓ " : ""}
              {toolLabel(tc.name)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function TypingIndicator({ hint }: { hint: string }) {
  return (
    <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
      <Avatar glyph="C" size={28} />
      <div style={{ flex: 1 }}>
        <div
          style={{
            fontSize: 11,
            color: "var(--fg-3)",
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            fontWeight: 600,
            marginBottom: 6,
          }}
        >
          Cadence · assistant
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "6px 4px",
          }}
        >
          <span
            style={{
              width: 36,
              height: 2,
              background: "var(--primary-500)",
              borderRadius: 2,
              display: "inline-block",
              animation: "pulse 1.4s var(--ease-in-out) infinite",
            }}
          />
          <span style={{ fontSize: 12.5, color: "var(--fg-3)" }}>{hint}</span>
        </div>
      </div>
    </div>
  );
}
