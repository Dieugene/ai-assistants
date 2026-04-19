import { Fragment, type CSSProperties } from "react";
import type {
  Artifact,
  ArtifactStatus,
  KeyResultData,
  MetricType,
  ObjectiveData,
} from "@/types";
import {
  METRIC_TYPES,
  STATUS_BADGE_MAP,
  STATUS_LABELS,
} from "@/data/dictionaries";
import {
  Avatar,
  Badge,
  EditableText,
  InlineNumber,
  SelectBase,
  initialsOf,
} from "./primitives";

export interface TableTabProps {
  artifacts: Artifact[];
  highlightArtifactId?: string | null;
  editField?: (
    artifactId: string,
    patch: Record<string, unknown>,
  ) => Promise<void>;
}

const th: CSSProperties = {
  padding: "10px 14px",
  fontSize: 11,
  textTransform: "uppercase",
  letterSpacing: "0.08em",
  fontWeight: 600,
  color: "var(--fg-3)",
  textAlign: "left",
};

const td: CSSProperties = {
  padding: "10px 14px",
  color: "var(--fg-2)",
  verticalAlign: "top",
  lineHeight: "18px",
};

const STATUS_CYCLE: ArtifactStatus[] = ["draft", "progress", "done", "risk"];
const nextStatus = (s: ArtifactStatus | undefined): ArtifactStatus => {
  const current = s ?? "progress";
  const idx = STATUS_CYCLE.indexOf(current);
  return STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length] ?? "progress";
};

export function TableTab({
  artifacts,
  highlightArtifactId,
  editField,
}: TableTabProps) {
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
        }}
      >
        Таблица заполнится, когда появятся Objectives и Key Results.
      </div>
    );
  }

  const patch = (id: string, p: Record<string, unknown>): void => {
    void editField?.(id, p);
  };

  return (
    <div
      style={{
        background: "var(--neutral-0)",
        borderRadius: "var(--radius-lg)",
        overflow: "hidden",
        border: "1px solid var(--neutral-100)",
      }}
    >
      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          fontSize: 13,
          tableLayout: "fixed",
        }}
      >
        <colgroup>
          <col style={{ width: "28%" }} />
          <col style={{ width: "13%" }} />
          <col style={{ width: "12%" }} />
          <col style={{ width: "12%" }} />
          <col style={{ width: "13%" }} />
          <col style={{ width: "12%" }} />
          <col style={{ width: "10%" }} />
        </colgroup>
        <thead>
          <tr style={{ background: "var(--neutral-50)" }}>
            <th style={th}>Key Result</th>
            <th style={th}>Тип метрики</th>
            <th style={{ ...th, textAlign: "right" }}>Baseline</th>
            <th style={{ ...th, textAlign: "right" }}>Target</th>
            <th style={th}>Владелец</th>
            <th style={th}>Источник</th>
            <th style={th}>Статус</th>
          </tr>
        </thead>
        <tbody>
          {objectives.map((obj, oi) => {
            const objData = obj.data_json as ObjectiveData;
            const krs = krsByObjective.get(obj.id) ?? [];
            return (
              <Fragment key={obj.id}>
                <tr>
                  <td
                    colSpan={7}
                    style={{
                      padding: "14px 14px 8px",
                      background: "var(--neutral-50)",
                      borderTop: "1px solid var(--neutral-100)",
                      borderBottom: "1px solid var(--neutral-100)",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        gap: 10,
                        alignItems: "baseline",
                        fontSize: 11,
                        color: "var(--fg-3)",
                        textTransform: "uppercase",
                        letterSpacing: "0.08em",
                        fontWeight: 600,
                        marginBottom: 4,
                      }}
                    >
                      <span>Objective · O-{oi + 1}</span>
                      <span>·</span>
                      <span
                        style={{
                          textTransform: "none",
                          letterSpacing: 0,
                          fontWeight: 500,
                          color: "var(--fg-3)",
                        }}
                      >
                        {krs.length} Key Results
                      </span>
                    </div>
                    <div
                      style={{
                        fontSize: 14,
                        fontWeight: 600,
                        color: "var(--fg-1)",
                        letterSpacing: "-0.005em",
                      }}
                    >
                      {objData.title ?? "—"}
                    </div>
                  </td>
                </tr>
                {krs.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      style={{
                        ...td,
                        fontStyle: "italic",
                        color: "var(--fg-muted)",
                      }}
                    >
                      KR для этой цели пока не сформулированы.
                    </td>
                  </tr>
                ) : (
                  krs.map((kr, ki) => {
                    const d = kr.data_json as KeyResultData;
                    const isHighlighted = highlightArtifactId === kr.id;
                    const unit = d.unit ?? "";
                    const status: ArtifactStatus = d.status ?? "progress";
                    const owner = d.owner ?? "";
                    return (
                      <tr
                        key={kr.id}
                        className={isHighlighted ? "highlight-once" : ""}
                        style={{ borderTop: "1px solid var(--neutral-100)" }}
                      >
                        <td style={td}>
                          <div
                            style={{
                              fontSize: 11,
                              color: "var(--fg-muted)",
                              fontFamily: "var(--font-mono)",
                              marginBottom: 2,
                            }}
                          >
                            KR-{oi + 1}.{ki + 1}
                          </div>
                          <EditableText
                            value={d.formulation ?? ""}
                            onChange={
                              editField
                                ? (v) => patch(kr.id, { formulation: v })
                                : undefined
                            }
                            placeholder="формулировка Key Result…"
                            style={{
                              fontSize: 13,
                              color: "var(--fg-1)",
                              lineHeight: "18px",
                            }}
                          />
                        </td>
                        <td style={td}>
                          {editField ? (
                            <SelectBase<MetricType>
                              value={(d.metric_type ?? "growth") as MetricType}
                              onChange={(v) =>
                                patch(kr.id, { metric_type: v })
                              }
                              options={METRIC_TYPES}
                              ariaLabel="Тип метрики"
                            />
                          ) : (
                            <span>{d.metric_type ?? "—"}</span>
                          )}
                        </td>
                        <td style={{ ...td, textAlign: "right" }}>
                          <InlineNumber
                            value={d.baseline ?? ""}
                            prefix={unit}
                            onChange={
                              editField
                                ? (v) => patch(kr.id, { baseline: v })
                                : undefined
                            }
                            ariaLabel="Baseline"
                          />
                        </td>
                        <td style={{ ...td, textAlign: "right" }}>
                          <InlineNumber
                            value={d.target ?? ""}
                            prefix={unit}
                            onChange={
                              editField
                                ? (v) => patch(kr.id, { target: v })
                                : undefined
                            }
                            ariaLabel="Target"
                          />
                        </td>
                        <td style={td}>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 8,
                            }}
                          >
                            <Avatar
                              glyph={initialsOf(owner)}
                              size={22}
                              tone="neutral"
                            />
                            <EditableText
                              value={owner}
                              onChange={
                                editField
                                  ? (v) => patch(kr.id, { owner: v })
                                  : undefined
                              }
                              placeholder="владелец"
                              style={{ fontSize: 13, flex: 1, minWidth: 0 }}
                            />
                          </div>
                        </td>
                        <td style={td}>
                          <EditableText
                            value={d.data_source ?? ""}
                            onChange={
                              editField
                                ? (v) => patch(kr.id, { data_source: v })
                                : undefined
                            }
                            placeholder="источник"
                            style={{
                              fontSize: 13,
                              color: "var(--fg-2)",
                            }}
                          />
                        </td>
                        <td style={td}>
                          <button
                            type="button"
                            onClick={
                              editField
                                ? () =>
                                    patch(kr.id, { status: nextStatus(status) })
                                : undefined
                            }
                            disabled={!editField}
                            style={{
                              background: "transparent",
                              border: "none",
                              padding: 0,
                              cursor: editField ? "pointer" : "default",
                              fontFamily: "inherit",
                            }}
                            aria-label={`Статус: ${STATUS_LABELS[status]}`}
                            title={
                              editField
                                ? "Клик — сменить статус"
                                : STATUS_LABELS[status]
                            }
                          >
                            <Badge status={STATUS_BADGE_MAP[status]}>
                              {STATUS_LABELS[status]}
                            </Badge>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
