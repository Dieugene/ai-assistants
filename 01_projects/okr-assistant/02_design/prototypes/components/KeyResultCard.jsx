/* global React, Badge */

const krFmt = n => n.toLocaleString("ru-RU", { maximumFractionDigits: 2 }).replace(/\s/g, "\u00A0");

const KeyResultCard = ({ kr, highlighted = false }) => {
  const progColor =
    kr.status === "done"  ? "var(--status-done-fg)" :
    kr.status === "risk"  ? "var(--status-risk-fg)" :
    kr.status === "draft" ? "var(--neutral-300)" :
    "var(--primary-500)";

  return (
    <div
      className={highlighted ? "highlight-once" : ""}
      style={{
        background: "var(--bg-card)",
        borderRadius: "var(--radius-lg)",
        padding: "14px 16px",
        display: "grid",
        gridTemplateColumns: "1fr auto",
        gap: "6px 16px",
        alignItems: "baseline",
      }}
    >
      <div style={{
        fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase",
        color: "var(--fg-3)", fontWeight: 600, gridColumn: "1/-1", marginBottom: -2,
      }}>
        Key Result · {kr.code}
      </div>
      <div style={{ fontSize: 15, fontWeight: 500, color: "var(--fg-1)", lineHeight: "22px" }}>
        {kr.title}
      </div>
      <div style={{ justifySelf: "end" }}><Badge status={kr.status} /></div>
      <div style={{
        gridColumn: "1/-1", display: "flex", alignItems: "baseline", gap: 12,
        fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums",
        fontSize: 13, color: "var(--fg-2)", marginTop: 4, flexWrap: "wrap",
      }}>
        <span>Baseline <b style={{ color: "var(--fg-1)", fontWeight: 500 }}>{kr.unit}{krFmt(kr.baseline)}</b></span>
        <span style={{ color: "var(--fg-muted)" }}>→</span>
        <span>Target <b style={{ color: "var(--fg-1)", fontWeight: 500 }}>{kr.unit}{krFmt(kr.target)}</b></span>
        <span style={{ marginLeft: "auto" }}>
          Current <b style={{ color: "var(--fg-1)", fontWeight: 500 }}>{kr.unit}{krFmt(kr.current)}</b>
        </span>
      </div>
      <div style={{
        gridColumn: "1/-1", height: 3, background: "var(--neutral-200)",
        borderRadius: 2, overflow: "hidden", marginTop: 4,
      }}>
        <span style={{
          display: "block", height: "100%", background: progColor, borderRadius: 2,
          width: `${Math.min(100, Math.max(4, kr.progress))}%`,
          transition: "width var(--dur-slow) var(--ease-out)",
        }} />
      </div>
    </div>
  );
};

window.KeyResultCard = KeyResultCard;
