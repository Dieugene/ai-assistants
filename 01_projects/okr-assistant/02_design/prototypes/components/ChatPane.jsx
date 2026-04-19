/* global React, Avatar */

const ChatPane = ({ messages, onSend, assistantTyping, retryError, onRetry }) => {
  const [draft, setDraft] = React.useState("");
  const scrollRef = React.useRef(null);

  React.useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, assistantTyping]);

  const submit = () => {
    const t = draft.trim();
    if (!t) return;
    onSend(t);
    setDraft("");
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", background: "var(--bg-app)" }}>
      <div ref={scrollRef} style={{
        flex: 1, overflowY: "auto", padding: "24px 28px 16px",
        display: "flex", flexDirection: "column", gap: 16,
      }}>
        {messages.map((m, i) => (
          <Message key={i} msg={m} />
        ))}
        {assistantTyping && <TypingIndicator hint={assistantTyping} />}
        {retryError && (
          <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
            <div style={{ width: 28, flexShrink: 0 }} />
            <div style={{
              flex: 1, background: "var(--status-risk-bg)", color: "var(--status-risk-fg)",
              padding: "12px 14px", borderRadius: 10, fontSize: 13.5, lineHeight: "20px",
              display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12,
            }}>
              <span>Не удалось получить ответ от ассистента — {retryError}.</span>
              <button onClick={onRetry} style={{
                background: "transparent", border: "1px solid var(--status-risk-fg)",
                padding: "4px 10px", borderRadius: 6, color: "var(--status-risk-fg)",
                fontSize: 12.5, fontFamily: "inherit", cursor: "pointer", fontWeight: 500, flexShrink: 0,
              }}>Повторить</button>
            </div>
          </div>
        )}
      </div>
      <div style={{
        borderTop: "1px solid var(--border-default)",
        padding: "14px 20px 18px", background: "var(--bg-surface)",
      }}>
        <div style={{
          display: "flex", gap: 10, alignItems: "flex-end",
          background: "var(--neutral-0)", border: "1px solid var(--border-default)",
          borderRadius: "var(--radius-lg)", padding: "10px 12px 10px 14px",
        }}>
          <textarea
            value={draft}
            onChange={e => setDraft(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } }}
            placeholder="Напишите сообщение — например, «сформулируй второй Objective»…"
            rows={1}
            style={{
              flex: 1, border: "none", outline: "none", resize: "none",
              fontFamily: "inherit", fontSize: 15, lineHeight: "22px",
              color: "var(--fg-1)", background: "transparent", padding: "2px 0", minHeight: 22, maxHeight: 140,
            }}
          />
          <button onClick={submit} disabled={!draft.trim()}
            style={{
              background: draft.trim() ? "var(--primary-500)" : "var(--neutral-200)",
              color: "#fff", border: "none", padding: "8px 14px", borderRadius: "var(--radius-md)",
              cursor: draft.trim() ? "pointer" : "not-allowed", fontSize: 13, fontWeight: 500, fontFamily: "inherit",
              transition: "background var(--dur-fast) var(--ease-out)",
            }}>Отправить</button>
        </div>
        <div style={{ marginTop: 8, fontSize: 11.5, color: "var(--fg-muted)" }}>
          Cadence предлагает формулировки. Ответственность за OKR остаётся за вами.
        </div>
      </div>
    </div>
  );
};

const Message = ({ msg }) => {
  const isAssistant = msg.role === "assistant";
  return (
    <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
      {isAssistant
        ? <Avatar glyph="C" size={28} />
        : <div style={{ width: 28, flexShrink: 0 }} />}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontSize: 11, color: "var(--fg-3)", textTransform: "uppercase",
          letterSpacing: "0.08em", fontWeight: 600, marginBottom: 6,
        }}>
          {isAssistant ? "Cadence · assistant" : "Вы"}
        </div>
        <div style={{
          padding: "14px 16px", borderRadius: 10, fontSize: 15, lineHeight: "22px", color: "var(--fg-1)",
          background: isAssistant ? "var(--bg-tinted)" : "var(--bg-subtle)",
          whiteSpace: "pre-wrap",
        }}>
          {msg.text}
        </div>
      </div>
    </div>
  );
};

const TypingIndicator = ({ hint }) => (
  <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
    <Avatar glyph="C" size={28} />
    <div style={{ flex: 1 }}>
      <div style={{
        fontSize: 11, color: "var(--fg-3)", textTransform: "uppercase",
        letterSpacing: "0.08em", fontWeight: 600, marginBottom: 6,
      }}>Cadence · assistant</div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 4px" }}>
        <span style={{
          width: 36, height: 2, background: "var(--primary-500)",
          borderRadius: 2, display: "inline-block",
          animation: "pulse 1.4s var(--ease-in-out) infinite",
        }} />
        <span style={{ fontSize: 12.5, color: "var(--fg-3)" }}>{hint || "печатает…"}</span>
      </div>
    </div>
  </div>
);

window.ChatPane = ChatPane;
