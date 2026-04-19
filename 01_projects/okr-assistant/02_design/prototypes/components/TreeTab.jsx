/* global React, Icon, ObjectiveCard, KeyResultCard */

const TreeTab = ({ tree, highlightId, onOpenDetail }) => {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {/* Contour root card */}
      <div style={{
        display: "inline-flex", alignSelf: "flex-start",
        padding: "10px 16px", borderRadius: "var(--radius-md)",
        background: "var(--neutral-0)", border: "1px dashed var(--neutral-300)",
        fontSize: 12, color: "var(--fg-3)", letterSpacing: "-0.005em",
      }}>
        <span style={{ fontWeight: 600, color: "var(--fg-1)", marginRight: 8 }}>{tree.name}</span>
        <span>· уровень «{window.LEVEL_LABEL?.[tree.level] || tree.level}» · {tree.horizon}</span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 24, marginTop: 6 }}>
        {tree.objectives.map(obj => (
          <div key={obj.id} style={{ position: "relative" }}>
            <ObjectiveCard obj={obj} highlighted={highlightId === obj.id} onClick={() => onOpenDetail({ kind: "objective", id: obj.id })} />
            <div style={{
              position: "absolute", left: 20, top: "100%", height: 10,
              width: 1, background: "var(--neutral-200)",
            }}/>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, paddingLeft: 36, marginTop: 12, position: "relative" }}>
              {/* Vertical connector */}
              <span style={{
                position: "absolute", left: 20, top: 0, bottom: 20, width: 1,
                background: "var(--neutral-200)",
              }}/>
              {obj.krs.map((kr, i) => (
                <div key={kr.id} style={{ position: "relative" }}>
                  <span style={{
                    position: "absolute", left: -16, top: 22, width: 14, height: 1,
                    background: "var(--neutral-200)",
                  }}/>
                  <div onClick={() => onOpenDetail({ kind: "kr", id: kr.id, objId: obj.id })} style={{ cursor: "pointer" }}>
                    <KeyResultCard kr={kr} highlighted={highlightId === kr.id} />
                  </div>
                </div>
              ))}
              <button style={{
                alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: 6,
                background: "transparent", border: "1px dashed var(--neutral-300)",
                padding: "7px 14px", borderRadius: "var(--radius-md)",
                color: "var(--fg-3)", fontSize: 13, fontFamily: "inherit", cursor: "pointer",
                marginTop: 2,
              }}>
                <Icon name="plus" size={14} /> Key Result к {obj.code}
              </button>
            </div>
          </div>
        ))}

        <button style={{
          alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: 6,
          background: "var(--bg-card)", border: "1px dashed var(--neutral-300)",
          padding: "10px 16px", borderRadius: "var(--radius-md)",
          color: "var(--fg-2)", fontSize: 13.5, fontWeight: 500, fontFamily: "inherit", cursor: "pointer",
        }}>
          <Icon name="plus" size={14} /> Сформулировать новый Objective
        </button>
      </div>
    </div>
  );
};

window.TreeTab = TreeTab;
