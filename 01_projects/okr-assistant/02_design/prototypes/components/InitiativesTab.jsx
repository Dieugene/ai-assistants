/* global React, Icon, EditableText */

const InitiativesTab = ({ tree, onAddInitiative, onEdit, onRemove }) => {
  const byKR = {};
  tree.objectives.forEach(o => o.krs.forEach(kr => {
    byKR[kr.id] = { kr, obj: o, items: [] };
  }));
  (tree.initiatives || []).forEach(i => {
    if (byKR[i.krId]) byKR[i.krId].items.push(i);
  });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ fontSize: 13.5, color: "var(--fg-3)", lineHeight: "20px", maxWidth: 640 }}>
        Инициативы — это действия, которыми команда двигает Key Results. Отделены от самих KR: здесь плоский список, сгруппированный по KR.
      </div>
      {tree.objectives.map(obj => (
        <div key={obj.id} style={{ background: "var(--bg-card)", borderRadius: "var(--radius-lg)", padding: "18px 22px" }}>
          <div style={{
            fontSize: 11, color: "var(--fg-3)", textTransform: "uppercase",
            letterSpacing: "0.08em", fontWeight: 600, marginBottom: 10,
          }}>Objective · {obj.code}</div>
          <div style={{ fontSize: 15, fontWeight: 600, color: "var(--fg-1)", letterSpacing: "-0.005em", marginBottom: 14 }}>
            {obj.title}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {obj.krs.map(kr => {
              const list = (tree.initiatives || []).filter(i => i.krId === kr.id);
              return (
                <div key={kr.id} style={{ paddingLeft: 14, borderLeft: "2px solid var(--neutral-100)" }}>
                  <div style={{ fontSize: 12.5, color: "var(--fg-3)", marginBottom: 6, display: "flex", gap: 8 }}>
                    <span style={{ fontFamily: "var(--font-mono)", color: "var(--fg-muted)" }}>{kr.code}</span>
                    <span>{kr.title}</span>
                  </div>
                  {list.length > 0 ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      {list.map(i => (
                        <div key={i.id} style={{
                          display: "grid", gridTemplateColumns: "1fr 160px 100px 24px", gap: 12,
                          padding: "9px 12px", background: "var(--neutral-0)",
                          borderRadius: "var(--radius-md)", fontSize: 13.5, alignItems: "baseline",
                        }}>
                          <EditableText value={i.title} onChange={v => onEdit(i.id, { title: v })} style={{ color: "var(--fg-1)" }} />
                          <span style={{ color: "var(--fg-3)" }}>
                            <EditableText value={i.owner} onChange={v => onEdit(i.id, { owner: v })} />
                          </span>
                          <span style={{ color: "var(--fg-3)" }}>
                            <EditableText value={i.due} onChange={v => onEdit(i.id, { due: v })} />
                          </span>
                          <button onClick={() => onRemove(i.id)} title="Удалить" style={{
                            background: "transparent", border: "none", color: "var(--fg-muted)",
                            cursor: "pointer", padding: 0, display: "flex",
                          }}><Icon name="x" size={14} /></button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ fontSize: 12.5, color: "var(--fg-muted)", fontStyle: "italic", padding: "4px 0" }}>
                      Инициативы пока не зафиксированы.
                    </div>
                  )}
                  <button onClick={() => onAddInitiative(kr.id)} style={{
                    display: "inline-flex", alignItems: "center", gap: 6,
                    background: "transparent", border: "none",
                    padding: "6px 0", marginTop: 4,
                    color: "var(--fg-3)", fontSize: 12.5, fontFamily: "inherit", cursor: "pointer",
                  }}>
                    <Icon name="plus" size={13} /> Добавить инициативу
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
};

window.InitiativesTab = InitiativesTab;
