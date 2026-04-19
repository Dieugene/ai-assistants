/* global React, Icon, Badge, Button, EditableText */

const ddFmt = n => (typeof n === "number" ? n : parseFloat(n) || 0)
  .toLocaleString("ru-RU", { maximumFractionDigits: 2 }).replace(/\s/g, "\u00A0");

const DetailDrawer = ({ open, item, tree, onClose, onEditKR, onEditObj }) => {
  if (!open || !item) return null;

  let content = null;
  if (item.kind === "objective") {
    const obj = tree.objectives.find(o => o.id === item.id);
    if (!obj) return null;
    content = (
      <React.Fragment>
        <DrawerHeader
          eyebrow={`Objective · ${obj.code} · ${obj.team}`}
          onClose={onClose}
        />
        <div style={{ padding: "6px 28px 28px", display: "flex", flexDirection: "column", gap: 20 }}>
          <EditableText value={obj.title} onChange={v => onEditObj(obj.id, { title: v })} multiline
            style={{ fontSize: 22, fontWeight: 600, lineHeight: "30px", letterSpacing: "-0.01em", color: "var(--fg-1)", fontFamily: "var(--font-display)" }} />
          <DDRow label="Описание">
            <EditableText value={obj.desc} onChange={v => onEditObj(obj.id, { desc: v })} multiline
              style={{ fontSize: 14, lineHeight: "22px", color: "var(--fg-2)" }} />
          </DDRow>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
            <DDRow label="Статус"><Badge status={obj.status} /></DDRow>
            <DDRow label="Прогресс">
              <span style={{ fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums", color: "var(--fg-1)", fontWeight: 500 }}>
                {obj.progress}% · {obj.daysLeft} дней осталось
              </span>
            </DDRow>
          </div>
          <DDRow label={`Key Results (${obj.krs.length})`}>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 4 }}>
              {obj.krs.map(kr => (
                <div key={kr.id} style={{ display: "flex", gap: 10, alignItems: "baseline", fontSize: 13.5 }}>
                  <span style={{ fontFamily: "var(--font-mono)", color: "var(--fg-muted)", width: 56, flexShrink: 0 }}>{kr.code}</span>
                  <span style={{ flex: 1, color: "var(--fg-1)" }}>{kr.title}</span>
                  <Badge status={kr.status} />
                </div>
              ))}
            </div>
          </DDRow>
        </div>
      </React.Fragment>
    );
  } else if (item.kind === "kr") {
    let kr, obj;
    for (const o of tree.objectives) {
      const found = o.krs.find(k => k.id === item.id);
      if (found) { kr = found; obj = o; break; }
    }
    if (!kr) return null;

    const progColor =
      kr.status === "done"  ? "var(--status-done-fg)" :
      kr.status === "risk"  ? "var(--status-risk-fg)" :
      kr.status === "draft" ? "var(--neutral-300)" :
      "var(--primary-500)";

    content = (
      <React.Fragment>
        <DrawerHeader
          eyebrow={`Key Result · ${kr.code} — под ${obj.code}`}
          onClose={onClose}
        />
        <div style={{ padding: "6px 28px 28px", display: "flex", flexDirection: "column", gap: 20 }}>
          <EditableText value={kr.title} onChange={v => onEditKR(obj.id, kr.id, { title: v })} multiline
            style={{ fontSize: 20, fontWeight: 600, lineHeight: "28px", letterSpacing: "-0.005em", color: "var(--fg-1)", fontFamily: "var(--font-display)" }} />

          <div style={{ background: "var(--neutral-50)", borderRadius: "var(--radius-md)", padding: "14px 16px" }}>
            <div style={{
              display: "flex", gap: 20, justifyContent: "space-between",
              fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums", fontSize: 13,
            }}>
              <Stat label="Baseline" value={`${kr.unit}${ddFmt(kr.baseline)}`} muted />
              <Stat label="Current"  value={`${kr.unit}${ddFmt(kr.current)}`} />
              <Stat label="Target"   value={`${kr.unit}${ddFmt(kr.target)}`} muted />
            </div>
            <div style={{
              height: 3, background: "var(--neutral-200)", borderRadius: 2,
              marginTop: 12, overflow: "hidden",
            }}>
              <span style={{
                display: "block", height: "100%", background: progColor,
                width: `${Math.min(100, Math.max(4, kr.progress))}%`,
              }}/>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
            <DDRow label="Владелец">
              <EditableText value={kr.owner} onChange={v => onEditKR(obj.id, kr.id, { owner: v })} style={{ fontSize: 14 }} />
            </DDRow>
            <DDRow label="Источник данных">
              <EditableText value={kr.source} onChange={v => onEditKR(obj.id, kr.id, { source: v })} style={{ fontSize: 14 }} />
            </DDRow>
            <DDRow label="Статус">
              <div style={{ display: "flex", gap: 6 }}>
                {["draft", "progress", "done", "risk"].map(s => {
                  const active = s === kr.status;
                  return (
                    <button key={s} onClick={() => onEditKR(obj.id, kr.id, { status: s })} style={{
                      padding: "2px 2px", border: "none", background: "transparent", cursor: "pointer",
                      opacity: active ? 1 : 0.45,
                      transition: "opacity var(--dur-fast)",
                    }}><Badge status={s} /></button>
                  );
                })}
              </div>
            </DDRow>
            <DDRow label="Прогресс">
              <span style={{ fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums", color: "var(--fg-1)", fontWeight: 500, fontSize: 14 }}>
                {kr.progress}%
              </span>
            </DDRow>
          </div>
        </div>
      </React.Fragment>
    );
  }

  return (
    <div onClick={onClose} style={{
      position: "absolute", inset: 0, zIndex: 20,
      background: "rgba(22,20,14,0.18)",
      animation: "fadeIn var(--dur-fast) var(--ease-out)",
    }}>
      <div onClick={e => e.stopPropagation()} style={{
        position: "absolute", right: 0, top: 0, bottom: 0, width: "min(560px, 90%)",
        background: "var(--bg-surface)", boxShadow: "var(--shadow-lg)",
        display: "flex", flexDirection: "column", overflowY: "auto",
        animation: "slideInRight var(--dur-med) var(--ease-out)",
      }}>
        {content}
      </div>
    </div>
  );
};

const DrawerHeader = ({ eyebrow, onClose }) => (
  <div style={{
    padding: "22px 28px 10px", display: "flex", justifyContent: "space-between",
    alignItems: "flex-start", borderBottom: "1px solid var(--neutral-100)", marginBottom: 10,
  }}>
    <div style={{ fontSize: 11, color: "var(--fg-3)", textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 600 }}>
      {eyebrow}
    </div>
    <button onClick={onClose} style={{
      width: 28, height: 28, border: "none", borderRadius: 6, background: "transparent",
      color: "var(--fg-3)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
    }}><Icon name="x" size={16} /></button>
  </div>
);

const DDRow = ({ label, children }) => (
  <div>
    <div style={{ fontSize: 11, color: "var(--fg-3)", textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 600, marginBottom: 6 }}>{label}</div>
    {children}
  </div>
);

const Stat = ({ label, value, muted }) => (
  <div>
    <div style={{ fontSize: 10.5, color: "var(--fg-3)", textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 600, marginBottom: 2 }}>{label}</div>
    <div style={{ fontSize: 16, fontWeight: muted ? 400 : 600, color: muted ? "var(--fg-2)" : "var(--fg-1)" }}>{value}</div>
  </div>
);

window.DetailDrawer = DetailDrawer;
