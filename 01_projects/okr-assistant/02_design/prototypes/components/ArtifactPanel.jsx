/* global React, Icon, ContextTab, TreeTab, TableTab, CadenceTab, InitiativesTab, DetailDrawer */

const TAB_DEFS = [
  { value: "context",     label: "Контекст"   },
  { value: "tree",        label: "Дерево OKR" },
  { value: "table",       label: "Таблица OKR"},
  { value: "cadence",     label: "Каденция"   },
  { value: "initiatives", label: "Инициативы" },
];

const ArtifactPanel = ({
  tree, activeTab, onTabChange, updatedTabs = new Set(),
  highlightId, highlightKey,
  onEditKR, onEditObj, onEditContext, onEditCadence, onAddCheckpoint, onEditCheckpoint,
  onAddInitiative, onEditInitiative, onRemoveInitiative,
}) => {
  const [drawer, setDrawer] = React.useState(null);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", background: "var(--neutral-25)", position: "relative" }}>
      {/* Tabs */}
      <div style={{
        background: "var(--bg-surface)", borderBottom: "1px solid var(--border-default)",
        padding: "0 20px", display: "flex", gap: 2,
      }}>
        {TAB_DEFS.map(t => {
          const active = activeTab === t.value;
          const updated = updatedTabs.has(t.value) && !active;
          return (
            <button key={t.value} onClick={() => onTabChange(t.value)} style={{
              position: "relative", padding: "14px 16px", fontSize: 14, fontWeight: 500,
              cursor: "pointer", border: "none", background: "transparent", fontFamily: "inherit",
              color: active ? "var(--primary-700)" : "var(--fg-3)",
              borderBottom: `2px solid ${active ? "var(--primary-500)" : "transparent"}`,
              marginBottom: -1, letterSpacing: "-0.005em",
              transition: "color var(--dur-fast) var(--ease-out)",
              display: "inline-flex", alignItems: "center", gap: 8,
            }}>
              {t.label}
              {updated && (
                <span className="tab-dot-anim" style={{
                  width: 7, height: 7, borderRadius: 999, background: "var(--primary-500)",
                }}/>
              )}
            </button>
          );
        })}
      </div>

      {/* Content */}
      <div style={{ flex: 1, overflowY: "auto", padding: "24px 24px 48px" }}>
        {activeTab === "context" && (
          <ContextTab ctx={tree.context} onChange={onEditContext} highlightKey={highlightKey} />
        )}
        {activeTab === "tree" && (
          <TreeTab tree={tree} highlightId={highlightId} onOpenDetail={setDrawer} />
        )}
        {activeTab === "table" && (
          <TableTab tree={tree} highlightId={highlightId} onEditKR={onEditKR} />
        )}
        {activeTab === "cadence" && (
          <CadenceTab
            rules={tree.cadenceRules}
            checkpoints={tree.checkpoints}
            onRuleChange={onEditCadence}
            onCheckpointChange={onEditCheckpoint}
            onAddCheckpoint={onAddCheckpoint}
          />
        )}
        {activeTab === "initiatives" && (
          <InitiativesTab
            tree={tree}
            onAddInitiative={onAddInitiative}
            onEdit={onEditInitiative}
            onRemove={onRemoveInitiative}
          />
        )}
      </div>

      <DetailDrawer
        open={!!drawer} item={drawer} tree={tree}
        onClose={() => setDrawer(null)}
        onEditKR={onEditKR}
        onEditObj={onEditObj}
      />
    </div>
  );
};

window.ArtifactPanel = ArtifactPanel;
