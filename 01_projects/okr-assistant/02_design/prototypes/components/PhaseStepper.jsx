/* global React, PHASES, Icon */

const PhaseStepper = ({ current, completed = [], onClickPhase }) => {
  const currentIdx = PHASES.findIndex(p => p.id === current);
  return (
    <div style={{
      display: "flex", alignItems: "stretch", gap: 0,
      padding: "10px 20px", background: "var(--bg-surface)",
      borderBottom: "1px solid var(--border-default)",
    }}>
      {PHASES.map((p, i) => {
        const isDone    = completed.includes(p.id) || i < currentIdx;
        const isCurrent = p.id === current;
        const isUpcoming= !isDone && !isCurrent;

        const fg = isCurrent ? "var(--primary-700)"
                  : isDone   ? "var(--fg-2)"
                  :             "var(--fg-muted)";
        const bg = isCurrent ? "var(--primary-50)" : "transparent";
        const dot = isCurrent ? "var(--primary-500)"
                  : isDone    ? "var(--primary-300)"
                  :             "var(--neutral-300)";

        return (
          <React.Fragment key={p.id}>
            <button
              onClick={() => onClickPhase?.(p.id)}
              className="step-btn"
              title={`Фаза: ${p.label}`}
              style={{
                display: "flex", alignItems: "center", gap: 8,
                padding: "6px 10px", borderRadius: 6, background: bg,
                border: "none", cursor: "pointer", fontFamily: "inherit",
                transition: "background var(--dur-fast) var(--ease-out)",
              }}
            >
              <span style={{
                width: 18, height: 18, borderRadius: 999,
                display: "inline-flex", alignItems: "center", justifyContent: "center",
                background: isDone ? "var(--primary-500)" : dot,
                color: "#fff", fontSize: 11, fontWeight: 600, fontVariantNumeric: "tabular-nums",
              }}>
                {isDone ? (
                  <Icon name="check" size={12} stroke={2.25} />
                ) : (
                  <span style={{ fontFamily: "var(--font-mono)" }}>{i + 1}</span>
                )}
              </span>
              <span className="step-label" style={{
                fontSize: 13, fontWeight: isCurrent ? 600 : 500,
                color: fg, letterSpacing: "-0.005em",
                transition: "color var(--dur-fast) var(--ease-out)",
              }}>{p.label}</span>
            </button>
            {i < PHASES.length - 1 && (
              <div style={{
                alignSelf: "center", flex: 1, maxWidth: 24, height: 1,
                background: i < currentIdx ? "var(--primary-300)" : "var(--neutral-200)",
                margin: "0 4px",
              }}/>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};

window.PhaseStepper = PhaseStepper;
