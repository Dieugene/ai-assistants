/* global React, Icon, Badge */

const ObjectiveCard = ({ obj, highlighted = false, onClick }) => {
  return (
    <div
      onClick={onClick}
      className={highlighted ? "highlight-once" : ""}
      style={{
        background: "var(--bg-card)",
        borderRadius: "var(--radius-lg)",
        padding: "20px 24px 20px 28px",
        position: "relative",
        display: "flex",
        flexDirection: "column",
        gap: 10,
        cursor: onClick ? "pointer" : "default",
        transition: "background var(--dur-fast) var(--ease-out)",
      }}
    >
      <span style={{
        position: "absolute", left: 0, top: 10, bottom: 10, width: 3,
        borderRadius: "0 3px 3px 0", background: "var(--primary-500)",
      }} />
      <div style={{
        display: "flex", gap: 8, alignItems: "center", fontSize: 11,
        color: "var(--fg-3)", textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 600,
      }}>
        <span>Objective · {obj.code}</span>
        <span>·</span>
        <span>{obj.team}</span>
      </div>
      <div style={{ fontSize: 17, fontWeight: 600, color: "var(--fg-1)", lineHeight: "24px", letterSpacing: "-0.005em" }}>
        {obj.title}
      </div>
      {obj.desc && (
        <div style={{ fontSize: 14, color: "var(--fg-2)", lineHeight: "20px" }}>{obj.desc}</div>
      )}
      <div style={{
        display: "flex", justifyContent: "space-between", alignItems: "center",
        paddingTop: 8, borderTop: "1px solid var(--neutral-100)",
        fontSize: 12, color: "var(--fg-3)",
      }}>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <Badge status={obj.status} />
          <span>{obj.krCount} Key Results</span>
        </div>
        <span className="metric" style={{
          fontFamily: "var(--font-mono)",
          fontVariantNumeric: "tabular-nums",
          color: "var(--fg-1)", fontWeight: 500,
        }}>
          {obj.progress}% · {obj.daysLeft} дней осталось
        </span>
      </div>
    </div>
  );
};

window.ObjectiveCard = ObjectiveCard;
