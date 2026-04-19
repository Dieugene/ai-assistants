/* global React, Badge, EditableText, Icon */

const METRIC_TYPES = [
  { id: "growth",      label: "Рост"       },
  { id: "achievement", label: "Достижение" },
  { id: "share",       label: "Доля"       },
  { id: "binary",      label: "Бинарный"   },
];
const MT_LABEL = Object.fromEntries(METRIC_TYPES.map(m => [m.id, m.label]));

const fmtTable = n => (typeof n === "number" ? n : parseFloat(n) || 0)
  .toLocaleString("ru-RU", { maximumFractionDigits: 2 })
  .replace(/\s/g, "\u00A0");

const TableTab = ({ tree, onEditKR, highlightId }) => {
  return (
    <div style={{
      background: "var(--neutral-0)", borderRadius: "var(--radius-lg)",
      overflow: "hidden", border: "1px solid var(--neutral-100)",
    }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, tableLayout: "fixed" }}>
        <colgroup>
          <col style={{ width: "28%" }} />
          <col style={{ width: "13%" }} />
          <col style={{ width: "12%" }} />
          <col style={{ width: "12%" }} />
          <col style={{ width: "13%" }} />
          <col style={{ width: "12%" }} />
          <col style={{ width: "10%" }} />
        </colgroup>
        <thead>
          <tr style={{ background: "var(--neutral-50)" }}>
            <th style={th}>Key Result</th>
            <th style={th}>Тип метрики</th>
            <th style={{ ...th, textAlign: "right" }}>Baseline</th>
            <th style={{ ...th, textAlign: "right" }}>Target</th>
            <th style={th}>Владелец</th>
            <th style={th}>Источник</th>
            <th style={th}>Статус</th>
          </tr>
        </thead>
        <tbody>
          {tree.objectives.map(obj => (
            <React.Fragment key={obj.id}>
              <tr>
                <td colSpan={7} style={{
                  padding: "14px 14px 8px", background: "var(--neutral-50)",
                  borderTop: "1px solid var(--neutral-100)",
                  borderBottom: "1px solid var(--neutral-100)",
                }}>
                  <div style={{
                    display: "flex", gap: 10, alignItems: "baseline",
                    fontSize: 11, color: "var(--fg-3)", textTransform: "uppercase",
                    letterSpacing: "0.08em", fontWeight: 600, marginBottom: 4,
                  }}>
                    <span>Objective · {obj.code}</span>
                    <span>·</span>
                    <span style={{ textTransform: "none", letterSpacing: 0, fontWeight: 500, color: "var(--fg-3)" }}>
                      {obj.krs.length} Key Results
                    </span>
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: "var(--fg-1)", letterSpacing: "-0.005em" }}>
                    {obj.title}
                  </div>
                </td>
              </tr>
              {obj.krs.map(kr => (
                <tr key={kr.id} className={highlightId === kr.id ? "highlight-once" : ""} style={{ borderTop: "1px solid var(--neutral-100)" }}>
                  <td style={td}>
                    <div style={{ fontSize: 11, color: "var(--fg-muted)", fontFamily: "var(--font-mono)", marginBottom: 2 }}>{kr.code}</div>
                    <EditableText value={kr.title} onChange={v => onEditKR(obj.id, kr.id, { title: v })} style={{ fontSize: 13, color: "var(--fg-1)", lineHeight: "18px" }} />
                  </td>
                  <td style={td}>
                    <select value={kr.metricType} onChange={e => onEditKR(obj.id, kr.id, { metricType: e.target.value })} style={selectS}>
                      {METRIC_TYPES.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
                    </select>
                  </td>
                  <td style={{ ...td, ...tdMono, textAlign: "right" }}>
                    <InlineNumber value={kr.baseline} prefix={kr.unit} onChange={v => onEditKR(obj.id, kr.id, { baseline: v })} />
                  </td>
                  <td style={{ ...td, ...tdMono, textAlign: "right" }}>
                    <InlineNumber value={kr.target} prefix={kr.unit} onChange={v => onEditKR(obj.id, kr.id, { target: v })} />
                  </td>
                  <td style={td}>
                    <EditableText value={kr.owner} onChange={v => onEditKR(obj.id, kr.id, { owner: v })} style={{ fontSize: 13 }} />
                  </td>
                  <td style={td}>
                    <EditableText value={kr.source} onChange={v => onEditKR(obj.id, kr.id, { source: v })} style={{ fontSize: 13, color: "var(--fg-2)" }} />
                  </td>
                  <td style={td}><Badge status={kr.status} /></td>
                </tr>
              ))}
            </React.Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const InlineNumber = ({ value, prefix = "", onChange }) => {
  const [v, setV] = React.useState(String(value));
  React.useEffect(() => setV(String(value)), [value]);
  return (
    <span style={{ display: "inline-flex", alignItems: "baseline", gap: 2, justifyContent: "flex-end" }}>
      {prefix && <span style={{ color: "var(--fg-muted)" }}>{prefix}</span>}
      <input
        value={v}
        onChange={e => setV(e.target.value)}
        onBlur={() => { const n = parseFloat(v.replace(",", ".")); onChange(isNaN(n) ? value : n); }}
        onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") { setV(String(value)); e.currentTarget.blur(); }}}
        style={{
          fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums",
          fontSize: 13, textAlign: "right", width: "100%",
          border: "1px solid transparent", borderRadius: 4, padding: "3px 4px",
          background: "transparent", color: "var(--fg-1)", outline: "none",
        }}
      />
    </span>
  );
};

const th = {
  padding: "10px 14px", fontSize: 11, textTransform: "uppercase",
  letterSpacing: "0.08em", fontWeight: 600, color: "var(--fg-3)", textAlign: "left",
};
const td = { padding: "10px 14px", color: "var(--fg-2)", verticalAlign: "top", lineHeight: "18px" };
const tdMono = { fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums" };
const selectS = {
  fontFamily: "inherit", fontSize: 13, padding: "4px 8px",
  border: "1px solid var(--border-default)", borderRadius: 6,
  background: "var(--neutral-0)", color: "var(--fg-1)", width: "100%",
  cursor: "pointer",
};

window.TableTab = TableTab;
