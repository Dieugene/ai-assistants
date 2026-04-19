/* global React, Icon, Button, LEVELS, HORIZONS, USERS */

const NewContourModal = ({ open, currentUserId, onClose, onCreate }) => {
  const [level, setLevel] = React.useState("team");
  const [horizon, setHorizon] = React.useState("q1-26");
  const [customFrom, setCustomFrom] = React.useState("");
  const [customTo,   setCustomTo]   = React.useState("");
  const [name, setName] = React.useState("");
  const [owner, setOwner] = React.useState(currentUserId);

  React.useEffect(() => { if (open) setOwner(currentUserId); }, [open, currentUserId]);

  if (!open) return null;
  const canCreate = name.trim().length > 0;

  const handleCreate = () => {
    if (!canCreate) return;
    const horizonLabel = horizon === "custom"
      ? `${customFrom || "—"} – ${customTo || "—"}`
      : (HORIZONS.find(h => h.id === horizon)?.label || "").replace(/\s*\(.*\)$/, "");
    onCreate({ level, horizon: horizonLabel, name: name.trim(), ownerId: owner });
  };

  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(22,20,14,0.4)",
      display: "flex", alignItems: "center", justifyContent: "center",
      zIndex: 1000, animation: "fadeIn var(--dur-fast) var(--ease-out)",
    }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} style={{
        background: "var(--neutral-0)", borderRadius: "var(--radius-xl)",
        padding: "24px 28px 22px", boxShadow: "var(--shadow-lg)",
        width: 560, maxWidth: "calc(100vw - 48px)", position: "relative",
        display: "flex", flexDirection: "column", gap: 18,
      }}>
        <button onClick={onClose} style={{
          position: "absolute", top: 14, right: 14, width: 28, height: 28, borderRadius: 6,
          display: "flex", alignItems: "center", justifyContent: "center",
          color: "var(--fg-3)", cursor: "pointer", background: "transparent", border: "none",
        }}><Icon name="x" size={16} /></button>

        <div>
          <div style={{ fontSize: 18, fontWeight: 600, color: "var(--fg-1)", letterSpacing: "-0.005em" }}>
            Новый контур OKR
          </div>
          <div style={{ fontSize: 13, color: "var(--fg-3)", marginTop: 4 }}>
            Определите уровень, горизонт и владельца — детали уточним в диалоге с Cadence.
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          <NCField label="Уровень">
            <SelectBase value={level} onChange={e => setLevel(e.target.value)}>
              {LEVELS.map(l => <option key={l.id} value={l.id}>{l.label}</option>)}
            </SelectBase>
          </NCField>
          <NCField label="Горизонт">
            <SelectBase value={horizon} onChange={e => setHorizon(e.target.value)}>
              {HORIZONS.map(h => <option key={h.id} value={h.id}>{h.label}</option>)}
            </SelectBase>
          </NCField>
        </div>

        {horizon === "custom" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            <NCField label="Начало"><InputBase type="date" value={customFrom} onChange={e => setCustomFrom(e.target.value)} /></NCField>
            <NCField label="Окончание"><InputBase type="date" value={customTo}   onChange={e => setCustomTo(e.target.value)}   /></NCField>
          </div>
        )}

        <NCField label="Название контура">
          <InputBase
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="например, «Продуктовая команда, Q1 2026»"
            autoFocus
          />
        </NCField>

        <NCField label="Владелец">
          <SelectBase value={owner} onChange={e => setOwner(e.target.value)}>
            {Object.values(USERS).map(u => <option key={u.id} value={u.id}>{u.name} — {u.role}</option>)}
          </SelectBase>
        </NCField>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 2 }}>
          <Button variant="ghost" onClick={onClose}>Отмена</Button>
          <Button variant="primary" onClick={handleCreate} disabled={!canCreate}
            style={canCreate ? {} : { opacity: 0.5, cursor: "not-allowed" }}>
            Создать и открыть
          </Button>
        </div>
      </div>
    </div>
  );
};

const NCField = ({ label, children }) => (
  <div>
    <div style={{ fontSize: 12, color: "var(--fg-3)", fontWeight: 500, marginBottom: 6 }}>{label}</div>
    {children}
  </div>
);

const InputBase = React.forwardRef(({ style, ...rest }, ref) => (
  <input ref={ref} style={{
    fontFamily: "inherit", fontSize: 14, padding: "10px 12px",
    border: "1px solid var(--border-default)", borderRadius: "var(--radius-md)",
    background: "var(--neutral-0)", color: "var(--fg-1)", outline: "none", width: "100%",
    transition: "border-color var(--dur-fast) var(--ease-out), box-shadow var(--dur-fast) var(--ease-out)",
    ...style,
  }} {...rest} />
));

const SelectBase = ({ style, children, ...rest }) => (
  <select style={{
    fontFamily: "inherit", fontSize: 14, padding: "10px 12px",
    border: "1px solid var(--border-default)", borderRadius: "var(--radius-md)",
    background: "var(--neutral-0)", color: "var(--fg-1)", outline: "none", width: "100%", cursor: "pointer",
    ...style,
  }} {...rest}>{children}</select>
);

window.NewContourModal = NewContourModal;
