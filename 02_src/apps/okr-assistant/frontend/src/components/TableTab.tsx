import { Fragment, type CSSProperties } from "react";
import type { Artifact } from "@/types";
import { METRIC_TYPE_LABEL } from "@/data/dictionaries";
import type { KeyResultData } from "./KeyResultCard";
import type { ObjectiveData } from "./ObjectiveCard";

export interface TableTabProps {
  artifacts: Artifact[];
  highlightArtifactId?: string | null;
}

function fmt(v: number | string | null | undefined): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "number") {
    return v
      .toLocaleString("ru-RU", { maximumFractionDigits: 2 })
      .replace(/\s/g, "\u00A0");
  }
  return String(v);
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

const tdMono: CSSProperties = {
  fontFamily: "var(--font-mono)",
  fontVariantNumeric: "tabular-nums",
};

export function TableTab({ artifacts, highlightArtifactId }: TableTabProps) {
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
          <col style={{ width: "12%" }} />
          <col style={{ width: "13%" }} />
          <col style={{ width: "13%" }} />
          <col style={{ width: "13%" }} />
          <col style={{ width: "21%" }} />
        </colgroup>
        <thead>
          <tr style={{ background: "var(--neutral-50)" }}>
            <th style={th}>Key Result</th>
            <th style={th}>Метрика</th>
            <th style={{ ...th, textAlign: "right" }}>Baseline</th>
            <th style={{ ...th, textAlign: "right" }}>Target</th>
            <th style={th}>Владелец</th>
            <th style={th}>Источник</th>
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
                    colSpan={6}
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
                      colSpan={6}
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
                          <div
                            style={{
                              fontSize: 13,
                              color: "var(--fg-1)",
                              lineHeight: "18px",
                            }}
                          >
                            {d.formulation ?? "—"}
                          </div>
                        </td>
                        <td style={td}>
                          {d.metric_type
                            ? METRIC_TYPE_LABEL[d.metric_type]
                            : "—"}
                        </td>
                        <td style={{ ...td, ...tdMono, textAlign: "right" }}>
                          {unit}
                          {fmt(d.baseline)}
                        </td>
                        <td style={{ ...td, ...tdMono, textAlign: "right" }}>
                          {unit}
                          {fmt(d.target)}
                        </td>
                        <td style={td}>{d.owner ?? "—"}</td>
                        <td style={td}>{d.data_source ?? "—"}</td>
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
