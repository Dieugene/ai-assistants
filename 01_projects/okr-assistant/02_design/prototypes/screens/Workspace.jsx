/* global React, Icon, Button, Badge, PhaseStepper, ChatPane, ArtifactPanel,
   LEVEL_LABEL, PHASES, EditableText */

const Workspace = ({
  contour, onBack, onOpenExport, onChangeName, onChangeStage,
  onSend, messages, typing, retryError, onRetry,
  activeTab, onTabChange, updatedTabs,
  highlightId, highlightKey,
  onEditKR, onEditObj, onEditContext, onEditCadence, onAddCheckpoint, onEditCheckpoint,
  onAddInitiative, onEditInitiative, onRemoveInitiative,
  onClickPhase, completedPhases,
  leftPct = 40, rightPct = 60,
}) => {
  return (
    <main style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0, position: "relative" }}>
      {/* Thin header — contour identity */}
      <div style={{
        display: "flex", alignItems: "center", gap: 14,
        padding: "12px 20px", background: "var(--bg-surface)",
        borderBottom: "1px solid var(--border-default)",
      }}>
        <button onClick={onBack} className="ghost-btn" style={{
          display: "inline-flex", alignItems: "center", gap: 6, padding: "5px 10px", borderRadius: 6,
          border: "none", background: "transparent", color: "var(--fg-2)", fontSize: 13,
          fontFamily: "inherit", cursor: "pointer", fontWeight: 500,
          transition: "background var(--dur-fast) var(--ease-out)",
        }}>
          <Icon name="arrow-left" size={14} />
          Мои контуры
        </button>
        <div style={{ width: 1, height: 20, background: "var(--border-default)" }} />
        <div style={{ flex: 1, display: "flex", alignItems: "baseline", gap: 10, minWidth: 0 }}>
          <EditableText
            value={contour.name}
            onChange={onChangeName}
            style={{
              fontSize: 17, fontWeight: 600, color: "var(--fg-1)",
              letterSpacing: "-0.005em", maxWidth: "100%",
            }}
          />
          <span style={{
            fontSize: 11, padding: "2px 8px", borderRadius: 4,
            background: "var(--neutral-100)", color: "var(--fg-2)", fontWeight: 500, flexShrink: 0,
          }}>{LEVEL_LABEL[contour.level] || contour.level}</span>
          <span style={{ fontSize: 12.5, color: "var(--fg-3)", fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>
            {contour.horizon}
          </span>
          <Badge status={contour.stage} />
        </div>
        <Button variant="secondary" size="sm" leftIcon="download" onClick={onOpenExport}>Экспорт</Button>
      </div>

      {/* Two-column body */}
      <div style={{
        flex: 1, display: "grid",
        gridTemplateColumns: `${leftPct}fr ${rightPct}fr`,
        minHeight: 0,
      }}>
        {/* Chat zone */}
        <section style={{ borderRight: "1px solid var(--border-default)", display: "flex", flexDirection: "column", minHeight: 0 }}>
          <PhaseStepper current={contour.phase} completed={completedPhases} onClickPhase={onClickPhase} />
          <div style={{ flex: 1, minHeight: 0 }}>
            <ChatPane
              messages={messages}
              onSend={onSend}
              assistantTyping={typing}
              retryError={retryError}
              onRetry={onRetry}
            />
          </div>
        </section>

        {/* Artifact panel */}
        <section style={{ minHeight: 0 }}>
          <ArtifactPanel
            tree={contour}
            activeTab={activeTab}
            onTabChange={onTabChange}
            updatedTabs={updatedTabs}
            highlightId={highlightId}
            highlightKey={highlightKey}
            onEditKR={onEditKR}
            onEditObj={onEditObj}
            onEditContext={onEditContext}
            onEditCadence={onEditCadence}
            onAddCheckpoint={onAddCheckpoint}
            onEditCheckpoint={onEditCheckpoint}
            onAddInitiative={onAddInitiative}
            onEditInitiative={onEditInitiative}
            onRemoveInitiative={onRemoveInitiative}
          />
        </section>
      </div>
    </main>
  );
};

window.Workspace = Workspace;
