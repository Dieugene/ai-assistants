import type { Artifact } from "@/types";
import type { KeyResultData } from "./KeyResultCard";
import type { ObjectiveData } from "./ObjectiveCard";

export interface InitiativeData {
  title?: string;
  description?: string;
}

export interface InitiativesTabProps {
  artifacts: Artifact[];
}

export function InitiativesTab({ artifacts }: InitiativesTabProps) {
  const objectives = artifacts
    .filter((a) => a.kind === "objective")
    .sort((a, b) => a.position - b.position);
  const keyResults = artifacts
    .filter((a) => a.kind === "key_result")
    .sort((a, b) => a.position - b.position);
  const initiatives = artifacts
    .filter((a) => a.kind === "initiative")
    .sort((a, b) => a.position - b.position);

  if (initiatives.length === 0 && keyResults.length === 0) {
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
        Инициативы появятся после того, как будут сформулированы Key Results.
      </div>
    );
  }

  const krsByObjective = new Map<string, Artifact[]>();
  keyResults.forEach((kr) => {
    if (!kr.parent_id) return;
    const list = krsByObjective.get(kr.parent_id) ?? [];
    list.push(kr);
    krsByObjective.set(kr.parent_id, list);
  });

  const initiativesByKR = new Map<string, Artifact[]>();
  initiatives.forEach((i) => {
    if (!i.parent_id) return;
    const list = initiativesByKR.get(i.parent_id) ?? [];
    list.push(i);
    initiativesByKR.set(i.parent_id, list);
  });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div
        style={{
          fontSize: 13.5,
          color: "var(--fg-3)",
          lineHeight: "20px",
          maxWidth: 640,
        }}
      >
        Инициативы — действия, которыми команда двигает Key Results. Отделены от
        самих KR: здесь плоский список, сгруппированный по KR.
      </div>

      {objectives.map((obj, oi) => {
        const objData = obj.data_json as ObjectiveData;
        const krs = krsByObjective.get(obj.id) ?? [];
        return (
          <div
            key={obj.id}
            style={{
              background: "var(--bg-card)",
              borderRadius: "var(--radius-lg)",
              padding: "18px 22px",
            }}
          >
            <div
              style={{
                fontSize: 11,
                color: "var(--fg-3)",
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                fontWeight: 600,
                marginBottom: 10,
              }}
            >
              Objective · O-{oi + 1}
            </div>
            <div
              style={{
                fontSize: 15,
                fontWeight: 600,
                color: "var(--fg-1)",
                letterSpacing: "-0.005em",
                marginBottom: 14,
              }}
            >
              {objData.title ?? "—"}
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {krs.map((kr, ki) => {
                const krData = kr.data_json as KeyResultData;
                const list = initiativesByKR.get(kr.id) ?? [];
                return (
                  <div
                    key={kr.id}
                    style={{
                      paddingLeft: 14,
                      borderLeft: "2px solid var(--neutral-100)",
                    }}
                  >
                    <div
                      style={{
                        fontSize: 12.5,
                        color: "var(--fg-3)",
                        marginBottom: 6,
                        display: "flex",
                        gap: 8,
                      }}
                    >
                      <span
                        style={{
                          fontFamily: "var(--font-mono)",
                          color: "var(--fg-muted)",
                        }}
                      >
                        KR-{oi + 1}.{ki + 1}
                      </span>
                      <span>{krData.formulation ?? "—"}</span>
                    </div>
                    {list.length > 0 ? (
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: 6,
                        }}
                      >
                        {list.map((i) => {
                          const idata = i.data_json as InitiativeData;
                          return (
                            <div
                              key={i.id}
                              style={{
                                padding: "9px 12px",
                                background: "var(--neutral-0)",
                                borderRadius: "var(--radius-md)",
                                fontSize: 13.5,
                              }}
                            >
                              <div
                                style={{
                                  color: "var(--fg-1)",
                                  fontWeight: 500,
                                }}
                              >
                                {idata.title ?? "—"}
                              </div>
                              {idata.description && (
                                <div
                                  style={{
                                    color: "var(--fg-3)",
                                    fontSize: 12.5,
                                    marginTop: 4,
                                    lineHeight: "18px",
                                  }}
                                >
                                  {idata.description}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div
                        style={{
                          fontSize: 12.5,
                          color: "var(--fg-muted)",
                          fontStyle: "italic",
                          padding: "4px 0",
                        }}
                      >
                        Инициативы пока не зафиксированы.
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
