import type {
  Artifact,
  InitiativeData,
  KeyResultData,
  ObjectiveData,
} from "@/types";
import { EditableText, Icon } from "./primitives";

export interface InitiativesTabProps {
  artifacts: Artifact[];
  editField?: (
    artifactId: string,
    patch: Record<string, unknown>,
  ) => Promise<void>;
  sendMessage?: (text: string) => Promise<void>;
}

export function InitiativesTab({
  artifacts,
  editField,
  sendMessage,
}: InitiativesTabProps) {
  const objectives = artifacts
    .filter((a) => a.kind === "objective")
    .sort((a, b) => a.position - b.position);
  const keyResults = artifacts
    .filter((a) => a.kind === "key_result")
    .sort((a, b) => a.position - b.position);
  const initiatives = artifacts
    .filter((a) => a.kind === "initiative")
    .sort((a, b) => a.position - b.position);

  if (keyResults.length === 0) {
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
        Инициативы пока не зафиксированы. В ходе диалога ассистент предложит
        конкретные шаги.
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

  const patch = (id: string, p: Record<string, unknown>): void => {
    void editField?.(id, p);
  };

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
        Инициативы — действия, которыми команда двигает Key Results. Отделены
        от самих KR: здесь плоский список, сгруппированный по KR.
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
                const krCode = `KR-${oi + 1}.${ki + 1}`;
                const krFormulation = krData.formulation ?? "";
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
                        {krCode}
                      </span>
                      <span>{krFormulation || "—"}</span>
                    </div>
                    {list.length > 0 ? (
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: 6,
                        }}
                      >
                        {list.map((it) => {
                          const idata = it.data_json as InitiativeData;
                          return (
                            <div
                              key={it.id}
                              style={{
                                display: "grid",
                                gridTemplateColumns: "1fr 160px 100px 24px",
                                gap: 12,
                                padding: "9px 12px",
                                background: "var(--neutral-0)",
                                borderRadius: "var(--radius-md)",
                                fontSize: 13.5,
                                alignItems: "baseline",
                              }}
                            >
                              <EditableText
                                value={idata.title ?? ""}
                                onChange={
                                  editField
                                    ? (v) => patch(it.id, { title: v })
                                    : undefined
                                }
                                placeholder="формулировка инициативы…"
                                style={{
                                  color: "var(--fg-1)",
                                  fontWeight: 500,
                                }}
                              />
                              <EditableText
                                value={idata.owner ?? ""}
                                onChange={
                                  editField
                                    ? (v) => patch(it.id, { owner: v })
                                    : undefined
                                }
                                placeholder="владелец"
                                style={{ color: "var(--fg-3)" }}
                              />
                              <EditableText
                                value={idata.due ?? ""}
                                onChange={
                                  editField
                                    ? (v) => patch(it.id, { due: v })
                                    : undefined
                                }
                                placeholder="срок"
                                style={{ color: "var(--fg-3)" }}
                              />
                              {sendMessage ? (
                                <button
                                  type="button"
                                  aria-label="Удалить инициативу"
                                  title="Удалить"
                                  onClick={() =>
                                    void sendMessage(
                                      `Удалите инициативу «${idata.title ?? ""}».`,
                                    )
                                  }
                                  style={{
                                    background: "transparent",
                                    border: "none",
                                    color: "var(--fg-muted)",
                                    cursor: "pointer",
                                    padding: 0,
                                    display: "inline-flex",
                                    alignItems: "center",
                                  }}
                                >
                                  <Icon name="x" size={14} />
                                </button>
                              ) : (
                                <span />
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
                    {sendMessage && (
                      <button
                        type="button"
                        onClick={() =>
                          void sendMessage(
                            `Добавим инициативу к KR «${krFormulation}».`,
                          )
                        }
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                          background: "transparent",
                          border: "none",
                          padding: "6px 0",
                          marginTop: 4,
                          color: "var(--fg-3)",
                          fontSize: 12.5,
                          fontFamily: "inherit",
                          cursor: "pointer",
                        }}
                      >
                        <Icon name="plus" size={13} /> Добавить инициативу к{" "}
                        {krCode}
                      </button>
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
