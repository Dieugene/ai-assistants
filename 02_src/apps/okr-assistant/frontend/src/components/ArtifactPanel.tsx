import { useState } from "react";
import type { Artifact, Contour, Phase } from "@/types";
import { PhaseStepper } from "./PhaseStepper";
import { ContextTab } from "./ContextTab";
import { TreeTab } from "./TreeTab";
import { TableTab } from "./TableTab";
import { CadenceTab } from "./CadenceTab";
import { InitiativesTab } from "./InitiativesTab";
import { DetailDrawer } from "./DetailDrawer";

export type ArtifactTab =
  | "context"
  | "tree"
  | "table"
  | "cadence"
  | "initiatives";

const TAB_DEFS: Array<{ value: ArtifactTab; label: string }> = [
  { value: "context", label: "Контекст" },
  { value: "tree", label: "Дерево OKR" },
  { value: "table", label: "Таблица" },
  { value: "cadence", label: "Каденция" },
  { value: "initiatives", label: "Инициативы" },
];

export interface ArtifactPanelProps {
  artifacts: Artifact[];
  contour: Contour;
  phase: Phase | null;
  activeTab: ArtifactTab;
  onTabChange: (tab: ArtifactTab) => void;
  updatedTabs: Set<string>;
  highlightArtifactId?: string | null;
  onPhaseClick?: (phase: Phase) => void;
}

export function ArtifactPanel({
  artifacts,
  contour,
  phase,
  activeTab,
  onTabChange,
  updatedTabs,
  highlightArtifactId,
  onPhaseClick,
}: ArtifactPanelProps) {
  const [drawer, setDrawer] = useState<Artifact | null>(null);

  const context = artifacts.find((a) => a.kind === "context") ?? null;
  const cadence = artifacts.find((a) => a.kind === "cadence") ?? null;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        background: "var(--neutral-25)",
        position: "relative",
        minWidth: 0,
      }}
    >
      <PhaseStepper currentPhase={phase} onPhaseClick={onPhaseClick} />

      <div
        style={{
          background: "var(--bg-surface)",
          borderBottom: "1px solid var(--border-default)",
          padding: "0 20px",
          display: "flex",
          gap: 2,
          flexWrap: "wrap",
        }}
      >
        {TAB_DEFS.map((t) => {
          const active = activeTab === t.value;
          const updated = updatedTabs.has(t.value) && !active;
          return (
            <button
              key={t.value}
              type="button"
              onClick={() => onTabChange(t.value)}
              style={{
                position: "relative",
                padding: "14px 16px",
                fontSize: 14,
                fontWeight: 500,
                cursor: "pointer",
                border: "none",
                background: "transparent",
                fontFamily: "inherit",
                color: active ? "var(--primary-700)" : "var(--fg-3)",
                borderBottom: `2px solid ${
                  active ? "var(--primary-500)" : "transparent"
                }`,
                marginBottom: -1,
                letterSpacing: "-0.005em",
                transition: "color var(--dur-fast) var(--ease-out)",
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              {t.label}
              {updated && (
                <span
                  className="tab-dot-anim"
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: 999,
                    background: "var(--primary-500)",
                  }}
                />
              )}
            </button>
          );
        })}
      </div>

      <div
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "24px 24px 48px",
          minHeight: 0,
        }}
      >
        {activeTab === "context" && (
          <ContextTab context={context} contour={contour} />
        )}
        {activeTab === "tree" && (
          <TreeTab
            artifacts={artifacts}
            highlightArtifactId={highlightArtifactId}
            onArtifactClick={setDrawer}
          />
        )}
        {activeTab === "table" && (
          <TableTab
            artifacts={artifacts}
            highlightArtifactId={highlightArtifactId}
          />
        )}
        {activeTab === "cadence" && <CadenceTab cadence={cadence} />}
        {activeTab === "initiatives" && <InitiativesTab artifacts={artifacts} />}
      </div>

      <DetailDrawer
        artifact={drawer}
        open={!!drawer}
        onClose={() => setDrawer(null)}
      />
    </div>
  );
}
