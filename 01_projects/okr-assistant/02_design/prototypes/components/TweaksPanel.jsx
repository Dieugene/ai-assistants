/* global React, Icon */

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "chatWidth": 40,
  "showDemoHint": true,
  "emptyListOnStart": false,
  "chatDensity": "comfortable"
}/*EDITMODE-END*/;

const TweaksPanel = ({ open, tweaks, onChange, onClose }) => {
  if (!open) return null;
  return (
    <div style={{
      position: "fixed", bottom: 20, right: 20, zIndex: 900,
      background: "var(--neutral-0)", borderRadius: "var(--radius-lg)",
      boxShadow: "var(--shadow-lg)", padding: "16px 18px",
      width: 280, display: "flex", flexDirection: "column", gap: 14,
      animation: "slideUp var(--dur-med) var(--ease-out)",
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: "var(--fg-1)" }}>Tweaks</div>
        <button onClick={onClose} style={{ border: "none", background: "transparent", cursor: "pointer", color: "var(--fg-3)" }}>
          <Icon name="x" size={14} />
        </button>
      </div>

      <TwRow label={`Ширина чата: ${tweaks.chatWidth}%`}>
        <input type="range" min={30} max={60} step={5}
          value={tweaks.chatWidth}
          onChange={e => onChange({ chatWidth: parseInt(e.target.value, 10) })}
          style={{ accentColor: "var(--primary-500)", width: "100%" }} />
      </TwRow>

      <TwRow label="Подсказка demo-аккаунтов">
        <Toggle value={tweaks.showDemoHint} onChange={v => onChange({ showDemoHint: v })} />
      </TwRow>

      <TwRow label="Стартовое состояние списка">
        <Seg
          value={tweaks.emptyListOnStart ? "empty" : "filled"}
          onChange={v => onChange({ emptyListOnStart: v === "empty" })}
          options={[{ id: "filled", l: "С контурами" }, { id: "empty", l: "Пустой" }]}
        />
      </TwRow>

      <TwRow label="Плотность чата">
        <Seg
          value={tweaks.chatDensity}
          onChange={v => onChange({ chatDensity: v })}
          options={[{ id: "comfortable", l: "Комфорт" }, { id: "compact", l: "Плотно" }]}
        />
      </TwRow>
    </div>
  );
};

const TwRow = ({ label, children }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
    <div style={{ fontSize: 11, color: "var(--fg-3)", textTransform: "uppercase", letterSpacing: "0.06em", fontWeight: 600 }}>{label}</div>
    {children}
  </div>
);

const Toggle = ({ value, onChange }) => (
  <button onClick={() => onChange(!value)} style={{
    width: 38, height: 22, borderRadius: 999, padding: 2,
    background: value ? "var(--primary-500)" : "var(--neutral-200)",
    border: "none", cursor: "pointer", transition: "background 150ms",
    position: "relative",
  }}>
    <span style={{
      position: "absolute", top: 2, left: value ? 18 : 2, width: 18, height: 18,
      background: "#fff", borderRadius: 999, transition: "left 150ms",
    }} />
  </button>
);

const Seg = ({ value, onChange, options }) => (
  <div style={{ display: "flex", gap: 4 }}>
    {options.map(o => {
      const a = o.id === value;
      return (
        <button key={o.id} onClick={() => onChange(o.id)} style={{
          flex: 1, padding: "5px 8px", fontSize: 12, borderRadius: 6,
          border: `1px solid ${a ? "var(--primary-500)" : "var(--border-default)"}`,
          background: a ? "var(--primary-50)" : "var(--neutral-0)",
          color: a ? "var(--primary-700)" : "var(--fg-2)",
          fontFamily: "inherit", cursor: "pointer", fontWeight: a ? 600 : 500,
        }}>{o.l}</button>
      );
    })}
  </div>
);

Object.assign(window, { TweaksPanel, TWEAK_DEFAULTS });
