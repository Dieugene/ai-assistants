import type { Artifact, Contour } from "@/types";
import { LEVEL_LABEL } from "@/data/dictionaries";
import { Icon } from "./primitives";
import { ObjectiveCard, type ObjectiveData } from "./ObjectiveCard";
import { KeyResultCard } from "./KeyResultCard";

export interface TreeTabProps {
  artifacts: Artifact[];
  contour: Contour;
  highlightArtifactId?: string | null;
  onArtifactClick?: (artifact: Artifact) => void;
  sendMessage?: (text: string) => Promise<void>;
  editField?: (artifactId: string, patch: Record<string, unknown>) => Promise<void>;
}

export function TreeTab({
  artifacts,
  contour,
  highlightArtifactId,
  onArtifactClick,
  sendMessage,
  editField,
}: TreeTabProps) {
  const objectives = artifacts
    .filter((a) => a.kind === "objective")
    .sort((a, b) => a.position - b.position);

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

  const dispatchChat = (text: string): void => {
    void sendMessage?.(text);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {/* Contour root plaque */}
      <div
        style={{
          display: "inline-flex",
          alignSelf: "flex-start",
          padding: "10px 14px",
          borderRadius: "var(--radius-md)",
          background: "var(--neutral-0)",
          border: "1px dashed var(--neutral-300)",
          fontSize: 12,
          color: "var(--fg-3)",
          letterSpacing: "-0.005em",
        }}
      >
        <span style={{ fontWeight: 600, color: "var(--fg-1)", marginRight: 8 }}>
          {contour.title}
        </span>
        <span>
          · уровень «{LEVEL_LABEL[contour.level] ?? contour.level}» ·{" "}
          {contour.horizon}
        </span>
      </div>

      {objectives.length === 0 ? (
        <div
          style={{
            background: "var(--bg-card)",
            borderRadius: "var(--radius-lg)",
            padding: "24px 28px",
            textAlign: "center",
            color: "var(--fg-3)",
            fontSize: 14,
            lineHeight: "22px",
            marginTop: 12,
          }}
        >
          Пока нет Objectives — ассистент предложит их, как только соберёт
          достаточно контекста.
        </div>
      ) : null}

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 24,
          marginTop: 6,
        }}
      >
        {objectives.map((obj, oi) => {
          const krs = krsByObjective.get(obj.id) ?? [];
          const objCode = `O-${oi + 1}`;
          const objData = obj.data_json as ObjectiveData;
          const objTitle = objData.title ?? "Objective";
          return (
            <div key={obj.id} style={{ position: "relative" }}>
              <ObjectiveCard
                objective={obj}
                code={objCode}
                krCount={krs.length}
                highlight={highlightArtifactId === obj.id}
                onClick={onArtifactClick ? () => onArtifactClick(obj) : undefined}
                onEditField={
                  editField
                    ? (patch) => editField(obj.id, patch)
                    : undefined
                }
              />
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
                        onArtifactClick
                          ? () => onArtifactClick(kr)
                          : undefined
                      }
                      onEditField={
                        editField
                          ? (patch) => editField(kr.id, patch)
                          : undefined
                      }
                    />
                  </div>
                ))}
                {sendMessage && (
                  <button
                    type="button"
                    onClick={() =>
                      dispatchChat(
                        `Добавим ещё один Key Result к цели «${objTitle}».`,
                      )
                    }
                    style={{
                      alignSelf: "flex-start",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      background: "transparent",
                      border: "1px dashed var(--neutral-300)",
                      padding: "7px 14px",
                      borderRadius: "var(--radius-md)",
                      color: "var(--fg-3)",
                      fontSize: 13,
                      fontFamily: "inherit",
                      cursor: "pointer",
                      marginTop: 2,
                    }}
                  >
                    <Icon name="plus" size={14} /> Key Result к {objCode}
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {sendMessage && (
          <button
            type="button"
            onClick={() =>
              dispatchChat("Давайте сформулируем ещё один Objective.")
            }
            style={{
              alignSelf: "flex-start",
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              background: "var(--bg-card)",
              border: "1px dashed var(--neutral-300)",
              padding: "10px 16px",
              borderRadius: "var(--radius-md)",
              color: "var(--fg-2)",
              fontSize: 13.5,
              fontWeight: 500,
              fontFamily: "inherit",
              cursor: "pointer",
            }}
          >
            <Icon name="plus" size={14} /> Сформулировать новый Objective
          </button>
        )}
      </div>
    </div>
  );
}
