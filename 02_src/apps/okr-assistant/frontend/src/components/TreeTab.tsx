import type { Artifact } from "@/types";
import { ObjectiveCard } from "./ObjectiveCard";
import { KeyResultCard } from "./KeyResultCard";

export interface TreeTabProps {
  artifacts: Artifact[];
  highlightArtifactId?: string | null;
  onArtifactClick?: (artifact: Artifact) => void;
}

export function TreeTab({
  artifacts,
  highlightArtifactId,
  onArtifactClick,
}: TreeTabProps) {
  const objectives = artifacts
    .filter((a) => a.kind === "objective")
    .sort((a, b) => a.position - b.position);

  if (objectives.length === 0) {
    return (
      <div
        style={{
          background: "var(--bg-card)",
          borderRadius: "var(--radius-lg)",
          padding: "24px 28px",
          textAlign: "center",
          color: "var(--fg-3)",
          fontSize: 14,
          lineHeight: "22px",
        }}
      >
        Пока нет Objectives — ассистент предложит их, как только соберёт
        достаточно контекста.
      </div>
    );
  }

  const krsByObjective = new Map<string, Artifact[]>();
  artifacts
    .filter((a) => a.kind === "key_result")
    .sort((a, b) => a.position - b.position)
    .forEach((kr) => {
      if (!kr.parent_id) return;
      const list = krsByObjective.get(kr.parent_id) ?? [];
      list.push(kr);
      krsByObjective.set(kr.parent_id, list);
    });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      {objectives.map((obj, oi) => {
        const krs = krsByObjective.get(obj.id) ?? [];
        const objCode = `O-${oi + 1}`;
        return (
          <div key={obj.id} style={{ position: "relative" }}>
            <ObjectiveCard
              objective={obj}
              code={objCode}
              krCount={krs.length}
              highlight={highlightArtifactId === obj.id}
              onClick={onArtifactClick ? () => onArtifactClick(obj) : undefined}
            />
            {krs.length > 0 && (
              <div
                style={{
                  position: "absolute",
                  left: 20,
                  top: "100%",
                  height: 10,
                  width: 1,
                  background: "var(--neutral-200)",
                }}
              />
            )}
            {krs.length > 0 && (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  paddingLeft: 36,
                  marginTop: 12,
                  position: "relative",
                }}
              >
                <span
                  style={{
                    position: "absolute",
                    left: 20,
                    top: 0,
                    bottom: 20,
                    width: 1,
                    background: "var(--neutral-200)",
                  }}
                />
                {krs.map((kr, ki) => (
                  <div key={kr.id} style={{ position: "relative" }}>
                    <span
                      style={{
                        position: "absolute",
                        left: -16,
                        top: 22,
                        width: 14,
                        height: 1,
                        background: "var(--neutral-200)",
                      }}
                    />
                    <KeyResultCard
                      keyResult={kr}
                      code={`KR-${oi + 1}.${ki + 1}`}
                      highlight={highlightArtifactId === kr.id}
                      onClick={
                        onArtifactClick ? () => onArtifactClick(kr) : undefined
                      }
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
