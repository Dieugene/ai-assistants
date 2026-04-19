import type { ReactNode } from "react";
import type {
  Artifact,
  CadenceData,
  CheckpointData,
} from "@/types";
import {
  EditableText,
  Icon,
  RadioRow,
  type SelectOption,
} from "./primitives";
import { ListEditor } from "./ContextTab";

export interface CadenceTabProps {
  cadence: Artifact | null;
  checkpoints: Artifact[];
  editField?: (
    artifactId: string,
    patch: Record<string, unknown>,
  ) => Promise<void>;
  sendMessage?: (text: string) => Promise<void>;
}

const FREQUENCY_PRESET: SelectOption[] = [
  { value: "weekly", label: "еженедельно" },
  { value: "biweekly", label: "раз в 2 недели" },
  { value: "monthly", label: "ежемесячно" },
  { value: "quarterly", label: "квартально" },
];
const FREQ_VALUES = new Set(FREQUENCY_PRESET.map((o) => o.value));

const FORMAT_PRESET: SelectOption[] = [
  { value: "async", label: "асинхронно" },
  { value: "sync", label: "синхронно" },
  { value: "hybrid", label: "комбинированно" },
];
const FORMAT_VALUES = new Set(FORMAT_PRESET.map((o) => o.value));

export function CadenceTab({
  cadence,
  checkpoints,
  editField,
  sendMessage,
}: CadenceTabProps) {
  const data: CadenceData = (cadence?.data_json as CadenceData) ?? {};
  const patchCadence = (p: Record<string, unknown>): void => {
    if (!cadence) return;
    void editField?.(cadence.id, p);
  };

  const freqPreset = data.frequency && FREQ_VALUES.has(data.frequency);
  const formatPreset = data.format && FORMAT_VALUES.has(data.format);

  const sortedCheckpoints = [...checkpoints].sort(
    (a, b) => a.position - b.position,
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* Rules */}
      <div
        style={{
          background: "var(--bg-card)",
          borderRadius: "var(--radius-lg)",
          padding: "20px 24px",
        }}
      >
        <div
          style={{
            fontSize: 11,
            color: "var(--fg-3)",
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            fontWeight: 600,
            marginBottom: 16,
          }}
        >
          Общие правила каденции
        </div>

        {!cadence && (
          <div
            style={{
              fontSize: 13,
              color: "var(--fg-muted)",
              fontStyle: "italic",
              marginBottom: 12,
            }}
          >
            Правила ещё не заданы — обсудите с ассистентом ритм чекинов.
          </div>
        )}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "18px 32px",
            opacity: cadence ? 1 : 0.6,
            pointerEvents: cadence ? "auto" : "none",
          }}
        >
          <Field label="Ритм чекинов">
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 10,
                alignItems: "center",
              }}
            >
              <RadioRow
                value={freqPreset ? (data.frequency as string) : ""}
                onChange={(v) => patchCadence({ frequency: v })}
                options={FREQUENCY_PRESET}
                ariaLabel="Ритм чекинов"
              />
              <EditableText
                value={!freqPreset ? data.frequency ?? "" : ""}
                onChange={
                  editField
                    ? (v) => patchCadence({ frequency: v })
                    : undefined
                }
                placeholder="свой вариант…"
                style={{ fontSize: 13, color: "var(--fg-2)" }}
              />
            </div>
          </Field>

          <Field label="Формат встреч">
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 10,
                alignItems: "center",
              }}
            >
              <RadioRow
                value={formatPreset ? (data.format as string) : ""}
                onChange={(v) => patchCadence({ format: v })}
                options={FORMAT_PRESET}
                ariaLabel="Формат встреч"
              />
              <EditableText
                value={!formatPreset ? data.format ?? "" : ""}
                onChange={
                  editField ? (v) => patchCadence({ format: v }) : undefined
                }
                placeholder="свой вариант…"
                style={{ fontSize: 13, color: "var(--fg-2)" }}
              />
            </div>
          </Field>

          <Field label="Участники">
            <ListEditor
              items={data.participants ?? []}
              onChange={(list) => patchCadence({ participants: list })}
              disabled={!editField}
            />
          </Field>

          <Field label="Критерии эскалации">
            <ListEditor
              items={data.escalation_criteria ?? []}
              onChange={(list) =>
                patchCadence({ escalation_criteria: list })
              }
              disabled={!editField}
            />
          </Field>
        </div>
      </div>

      {/* Checkpoints */}
      <div
        style={{
          background: "var(--bg-card)",
          borderRadius: "var(--radius-lg)",
          padding: "20px 24px",
        }}
      >
        <div
          style={{
            fontSize: 11,
            color: "var(--fg-3)",
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            fontWeight: 600,
            marginBottom: 14,
          }}
        >
          Контрольные точки
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "minmax(180px, 1fr) minmax(0, 1.4fr) minmax(0, 1fr) minmax(0, 1fr) 24px",
            gap: "10px 20px",
            alignItems: "baseline",
            fontSize: 11,
            color: "var(--fg-3)",
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            fontWeight: 600,
            paddingBottom: 8,
            borderBottom: "1px solid var(--neutral-100)",
          }}
        >
          <div>Когда</div>
          <div>Что</div>
          <div>Участники</div>
          <div>Формат</div>
          <div />
        </div>

        {sortedCheckpoints.length === 0 ? (
          <div
            style={{
              padding: "14px 0",
              fontSize: 13,
              color: "var(--fg-muted)",
              fontStyle: "italic",
            }}
          >
            Контрольных точек пока нет.
          </div>
        ) : (
          sortedCheckpoints.map((cp, i) => {
            const d = cp.data_json as CheckpointData;
            const whoArray: string[] = Array.isArray(d.who)
              ? d.who
              : typeof d.who === "string"
                ? [d.who]
                : [];
            const whoText = whoArray.join(", ");
            const patchCp = (p: Record<string, unknown>): void => {
              void editField?.(cp.id, p);
            };
            const whenLabel = d.when && d.when.trim().length > 0 ? d.when : "контрольная точка";
            return (
              <div
                key={cp.id}
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "minmax(180px, 1fr) minmax(0, 1.4fr) minmax(0, 1fr) minmax(0, 1fr) 24px",
                  gap: "10px 20px",
                  padding: "12px 0",
                  borderBottom:
                    i < sortedCheckpoints.length - 1
                      ? "1px solid var(--neutral-100)"
                      : "none",
                  fontSize: 13.5,
                  lineHeight: "20px",
                  alignItems: "baseline",
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontSize: 13,
                    color: "var(--fg-2)",
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  <EditableText
                    value={d.when ?? ""}
                    onChange={
                      editField ? (v) => patchCp({ when: v }) : undefined
                    }
                    placeholder="когда…"
                    style={{ fontFamily: "var(--font-mono)" }}
                  />
                </div>
                <div style={{ color: "var(--fg-1)", fontWeight: 500 }}>
                  <EditableText
                    value={d.what ?? ""}
                    onChange={
                      editField ? (v) => patchCp({ what: v }) : undefined
                    }
                    placeholder="что обсуждаем…"
                  />
                </div>
                <div style={{ color: "var(--fg-2)" }}>
                  <EditableText
                    value={whoText}
                    onChange={
                      editField
                        ? (v) =>
                            patchCp({
                              who: v
                                .split(",")
                                .map((s) => s.trim())
                                .filter((s) => s.length > 0),
                            })
                        : undefined
                    }
                    placeholder="кто…"
                  />
                </div>
                <div style={{ color: "var(--fg-2)" }}>
                  <EditableText
                    value={d.format ?? ""}
                    onChange={
                      editField ? (v) => patchCp({ format: v }) : undefined
                    }
                    placeholder="формат…"
                  />
                </div>
                {sendMessage ? (
                  <button
                    type="button"
                    aria-label="Удалить точку"
                    title="Удалить"
                    onClick={() =>
                      void sendMessage(
                        `Удалите контрольную точку «${whenLabel}».`,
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
          })
        )}

        {sendMessage && (
          <button
            type="button"
            onClick={() =>
              void sendMessage(
                "Добавим ещё одну контрольную точку в каденцию.",
              )
            }
            style={{
              alignSelf: "flex-start",
              marginTop: 14,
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
            }}
          >
            <Icon name="plus" size={14} /> Добавить контрольную точку
          </button>
        )}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <div
        style={{
          fontSize: 12,
          color: "var(--fg-3)",
          fontWeight: 500,
          marginBottom: 8,
        }}
      >
        {label}
      </div>
      {children}
    </div>
  );
}
