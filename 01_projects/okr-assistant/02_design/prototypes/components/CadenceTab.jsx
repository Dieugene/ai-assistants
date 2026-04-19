/* global React, Icon, EditableText */

const FREQ = {
  checkin: [
    { id: "weekly",   label: "Еженедельно" },
    { id: "biweekly", label: "Раз в две недели" },
    { id: "other",    label: "Иная" },
  ],
  review: [
    { id: "monthly",   label: "Месячные"    },
    { id: "quarterly", label: "Квартальные" },
  ],
  format: [
    { id: "async",  label: "Асинхронно" },
    { id: "sync",   label: "Синхронно" },
    { id: "mixed",  label: "Смешанный" },
  ],
};

const CadenceTab = ({ rules, checkpoints, onRuleChange, onCheckpointChange, onAddCheckpoint }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
    {/* Общие правила */}
    <div style={{ background: "var(--bg-card)", borderRadius: "var(--radius-lg)", padding: "20px 24px" }}>
      <div style={{
        fontSize: 11, color: "var(--fg-3)", textTransform: "uppercase",
        letterSpacing: "0.08em", fontWeight: 600, marginBottom: 16,
      }}>Общие правила каденции</div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "18px 32px" }}>
        <CadField label="Частота чекинов по прогрессу KR">
          <RadioRow opts={FREQ.checkin} value={rules.checkinFreq} onChange={v => onRuleChange({ ...rules, checkinFreq: v })} />
        </CadField>
        <CadField label="Частота ревью">
          <RadioRow opts={FREQ.review} value={rules.reviewFreq} onChange={v => onRuleChange({ ...rules, reviewFreq: v })} />
        </CadField>
        <CadField label="Формат встреч">
          <RadioRow opts={FREQ.format} value={rules.format} onChange={v => onRuleChange({ ...rules, format: v })} />
        </CadField>
        <CadField label="Критерии эскалации">
          <EditableText
            value={rules.escalation}
            onChange={v => onRuleChange({ ...rules, escalation: v })}
            multiline
            placeholder="Опишите, когда KR или Objective требует эскалации…"
            style={{ fontSize: 14, lineHeight: "20px", color: "var(--fg-1)" }}
          />
        </CadField>
      </div>
    </div>

    {/* Контрольные точки */}
    <div style={{ background: "var(--bg-card)", borderRadius: "var(--radius-lg)", padding: "20px 24px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 14 }}>
        <div style={{ fontSize: 11, color: "var(--fg-3)", textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 600 }}>
          Контрольные точки
        </div>
        <button onClick={onAddCheckpoint} style={{
          display: "inline-flex", alignItems: "center", gap: 6,
          background: "transparent", border: "1px solid var(--border-default)",
          padding: "5px 10px", borderRadius: "var(--radius-md)",
          color: "var(--fg-2)", fontSize: 12.5, fontFamily: "inherit", cursor: "pointer",
        }}>
          <Icon name="plus" size={13} /> Добавить точку
        </button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "180px 1.4fr 1fr 1fr", gap: "10px 20px", alignItems: "baseline",
        fontSize: 11, color: "var(--fg-3)", textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 600, paddingBottom: 8,
        borderBottom: "1px solid var(--neutral-100)",
      }}>
        <div>Когда</div><div>Что</div><div>Участники</div><div>Формат</div>
      </div>
      {checkpoints.map((cp, i) => (
        <div key={cp.id} style={{
          display: "grid", gridTemplateColumns: "180px 1.4fr 1fr 1fr", gap: "10px 20px",
          padding: "12px 0", borderBottom: i < checkpoints.length - 1 ? "1px solid var(--neutral-100)" : "none",
          fontSize: 13.5, lineHeight: "20px", alignItems: "baseline",
        }}>
          <div style={{ fontFamily: "var(--font-mono)", fontSize: 13, color: "var(--fg-2)", fontVariantNumeric: "tabular-nums" }}>
            <EditableText value={cp.when} onChange={v => onCheckpointChange(cp.id, { when: v })} style={{ fontFamily: "var(--font-mono)" }} />
          </div>
          <div style={{ color: "var(--fg-1)", fontWeight: 500 }}>
            <EditableText value={cp.what} onChange={v => onCheckpointChange(cp.id, { what: v })} />
          </div>
          <div style={{ color: "var(--fg-2)" }}>
            <EditableText value={cp.who} onChange={v => onCheckpointChange(cp.id, { who: v })} />
          </div>
          <div style={{ color: "var(--fg-2)" }}>
            <EditableText value={cp.format} onChange={v => onCheckpointChange(cp.id, { format: v })} />
          </div>
        </div>
      ))}
    </div>
  </div>
);

const CadField = ({ label, children }) => (
  <div>
    <div style={{ fontSize: 12, color: "var(--fg-3)", fontWeight: 500, marginBottom: 8 }}>{label}</div>
    {children}
  </div>
);

const RadioRow = ({ opts, value, onChange }) => (
  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
    {opts.map(o => {
      const active = o.id === value;
      return (
        <button key={o.id} onClick={() => onChange(o.id)} style={{
          padding: "5px 11px", borderRadius: 999,
          border: `1px solid ${active ? "var(--primary-500)" : "var(--border-default)"}`,
          background: active ? "var(--primary-50)" : "var(--neutral-0)",
          color: active ? "var(--primary-700)" : "var(--fg-2)",
          fontSize: 12.5, fontWeight: active ? 600 : 500,
          fontFamily: "inherit", cursor: "pointer",
          transition: "all var(--dur-fast) var(--ease-out)",
        }}>{o.label}</button>
      );
    })}
  </div>
);

window.CadenceTab = CadenceTab;
