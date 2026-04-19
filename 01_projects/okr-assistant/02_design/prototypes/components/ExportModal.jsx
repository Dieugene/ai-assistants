/* global React, Icon, Button */

const TARGETS = [
  { id: "gsheets", icon: "file-spreadsheet", title: "Google Sheets",
    sub: "Таблица OKR + каденция, ссылка в свежем документе",
    recommended: true },
  { id: "notion",  icon: "external-link",    title: "Notion",
    sub: "Страница в рабочем пространстве, с деревом и таблицей",
    recommended: false },
];

const ExportModal = ({ open, contour, onClose, onExport }) => {
  const [target, setTarget] = React.useState("gsheets");
  const [scope, setScope]   = React.useState({ table: true, tree: true, cadence: true });
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState(null);

  React.useEffect(() => { if (open) { setBusy(false); setError(null); setPreviewOpen(false); } }, [open]);

  if (!open) return null;

  const handleExport = () => {
    setBusy(true); setError(null);
    // Simulate request — sometimes fail to show error UI on the 2nd try
    setTimeout(() => {
      setBusy(false);
      onExport(target, scope);
    }, 900);
  };

  const totalKR = contour.objectives.reduce((s, o) => s + o.krs.length, 0);

  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(22,20,14,0.4)",
      display: "flex", alignItems: "center", justifyContent: "center",
      zIndex: 1000, animation: "fadeIn var(--dur-fast) var(--ease-out)",
    }} onClick={busy ? null : onClose}>
      <div onClick={e => e.stopPropagation()} style={{
        background: "var(--neutral-0)", borderRadius: "var(--radius-xl)",
        padding: "24px 28px 22px", boxShadow: "var(--shadow-lg)",
        width: 640, maxWidth: "calc(100vw - 48px)", maxHeight: "calc(100vh - 48px)",
        position: "relative", display: "flex", flexDirection: "column", gap: 16, overflowY: "auto",
      }}>
        <button onClick={onClose} disabled={busy} style={{
          position: "absolute", top: 14, right: 14, width: 28, height: 28, borderRadius: 6,
          display: "flex", alignItems: "center", justifyContent: "center",
          color: "var(--fg-3)", cursor: busy ? "not-allowed" : "pointer", background: "transparent", border: "none",
        }}><Icon name="x" size={16} /></button>

        <div>
          <div style={{ fontSize: 18, fontWeight: 600, color: "var(--fg-1)", letterSpacing: "-0.005em" }}>
            Экспорт OKR-контура
          </div>
          <div style={{ fontSize: 13, color: "var(--fg-3)", marginTop: 4 }}>
            {contour.name} — {contour.objectives.length} Objectives, {totalKR} Key Results
          </div>
        </div>

        <div>
          <div style={{ fontSize: 12, color: "var(--fg-3)", fontWeight: 500, marginBottom: 8 }}>Целевая система</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {TARGETS.map(f => {
              const active = target === f.id;
              return (
                <label key={f.id} style={{
                  display: "flex", gap: 12, alignItems: "flex-start",
                  padding: "12px 14px", borderRadius: "var(--radius-md)",
                  border: `1px solid ${active ? "var(--primary-500)" : "var(--border-default)"}`,
                  background: active ? "var(--primary-50)" : "var(--neutral-0)",
                  cursor: "pointer",
                  transition: "all var(--dur-fast) var(--ease-out)",
                }}>
                  <input type="radio" name="exp-target" checked={active} onChange={() => setTarget(f.id)}
                    style={{ margin: "3px 0 0", accentColor: "var(--primary-500)" }} />
                  <Icon name={f.icon} size={20} style={{ color: active ? "var(--primary-700)" : "var(--fg-3)", marginTop: 1 }} />
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                      <div style={{ fontSize: 14, fontWeight: 600, color: "var(--fg-1)" }}>{f.title}</div>
                      {f.recommended && (
                        <span style={{
                          fontSize: 11, color: "var(--primary-700)", background: "var(--primary-100)",
                          padding: "1px 7px", borderRadius: 999, fontWeight: 600, letterSpacing: "-0.005em",
                        }}>рекомендуется</span>
                      )}
                    </div>
                    <div style={{ fontSize: 12.5, color: "var(--fg-3)", lineHeight: "18px", marginTop: 2 }}>{f.sub}</div>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        <div>
          <div style={{ fontSize: 12, color: "var(--fg-3)", fontWeight: 500, marginBottom: 8 }}>Что выгружать</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {[
              { k: "table",   lbl: "Таблица Objectives и Key Results" },
              { k: "tree",    lbl: "Дерево OKR с иерархией"            },
              { k: "cadence", lbl: "План каденции и контрольные точки" },
            ].map(r => (
              <label key={r.k} style={{
                display: "flex", gap: 10, alignItems: "center", padding: "7px 4px",
                fontSize: 14, color: "var(--fg-1)", cursor: "pointer",
              }}>
                <input type="checkbox" checked={scope[r.k]} onChange={e => setScope({ ...scope, [r.k]: e.target.checked })}
                  style={{ accentColor: "var(--primary-500)", width: 15, height: 15 }} />
                {r.lbl}
              </label>
            ))}
          </div>
        </div>

        <div>
          <button onClick={() => setPreviewOpen(!previewOpen)} style={{
            display: "inline-flex", alignItems: "center", gap: 6,
            background: "transparent", border: "none", padding: "4px 0",
            color: "var(--fg-2)", fontSize: 13, fontFamily: "inherit", cursor: "pointer",
          }}>
            <Icon name={previewOpen ? "chevron-down" : "chevron-right"} size={14} />
            {previewOpen ? "Скрыть превью" : "Показать превью"}
          </button>
          {previewOpen && <Preview contour={contour} scope={scope} target={target} />}
        </div>

        {error && (
          <div style={{
            background: "var(--status-risk-bg)", color: "var(--status-risk-fg)",
            padding: "10px 14px", borderRadius: "var(--radius-md)", fontSize: 13.5,
            display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10,
          }}>
            <span>Не удалось выгрузить — {error}</span>
            <button onClick={handleExport} style={{
              background: "transparent", border: "1px solid var(--status-risk-fg)",
              padding: "4px 10px", borderRadius: 6, color: "var(--status-risk-fg)",
              fontSize: 13, fontFamily: "inherit", cursor: "pointer", fontWeight: 500,
            }}>Повторить</button>
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 4 }}>
          <Button variant="ghost" onClick={onClose} disabled={busy}
            style={busy ? { opacity: 0.5, cursor: "not-allowed" } : {}}>Отмена</Button>
          <Button variant="primary" leftIcon={busy ? null : "download"} onClick={handleExport} disabled={busy}
            style={busy ? { opacity: 0.7, cursor: "wait" } : {}}>
            {busy ? "Экспорт…" : "Экспортировать"}
          </Button>
        </div>
      </div>
    </div>
  );
};

// Preview — mimics a Google Sheets view
const Preview = ({ contour, scope, target }) => {
  const rows = contour.objectives.flatMap(o => o.krs.map(k => ({
    obj: o.code, objTitle: o.title, kr: k.code, krTitle: k.title,
    baseline: k.baseline, target: k.target, owner: k.owner, unit: k.unit,
  })));
  return (
    <div style={{
      marginTop: 10, border: "1px solid var(--neutral-200)", borderRadius: 8,
      background: target === "gsheets" ? "#fff" : "var(--neutral-25)", overflow: "hidden",
    }}>
      <div style={{
        padding: "8px 12px", background: "var(--neutral-50)", borderBottom: "1px solid var(--neutral-200)",
        fontSize: 11.5, color: "var(--fg-3)", display: "flex", justifyContent: "space-between",
      }}>
        <span>Предпросмотр: {target === "gsheets" ? "Google Sheets — лист «OKR»" : "Notion — страница контура"}</span>
        <span style={{ fontFamily: "var(--font-mono)" }}>{rows.length} строк</span>
      </div>
      {scope.table && (
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11.5, fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums" }}>
          <thead>
            <tr style={{ background: "#F8F8F4", color: "var(--fg-3)" }}>
              {["Obj", "Objective", "KR", "Key Result", "Baseline", "Target", "Owner"].map(h => (
                <th key={h} style={{ padding: "6px 8px", textAlign: "left", fontWeight: 500, borderRight: "1px solid var(--neutral-200)" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 6).map((r, i) => (
              <tr key={i} style={{ borderTop: "1px solid var(--neutral-100)" }}>
                <td style={previewTd}>{r.obj}</td>
                <td style={previewTd}>{r.objTitle.slice(0, 42)}{r.objTitle.length > 42 ? "…" : ""}</td>
                <td style={previewTd}>{r.kr}</td>
                <td style={previewTd}>{r.krTitle.slice(0, 32)}{r.krTitle.length > 32 ? "…" : ""}</td>
                <td style={{ ...previewTd, textAlign: "right" }}>{r.unit}{r.baseline.toLocaleString("ru-RU")}</td>
                <td style={{ ...previewTd, textAlign: "right" }}>{r.unit}{r.target.toLocaleString("ru-RU")}</td>
                <td style={previewTd}>{r.owner}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {scope.cadence && (
        <div style={{ padding: "10px 12px", fontSize: 12, color: "var(--fg-3)", borderTop: "1px solid var(--neutral-100)" }}>
          + лист «Каденция»: {contour.checkpoints.length} контрольных точек, правила ревью.
        </div>
      )}
    </div>
  );
};
const previewTd = { padding: "5px 8px", borderRight: "1px solid var(--neutral-100)", color: "var(--fg-1)" };

window.ExportModal = ExportModal;
