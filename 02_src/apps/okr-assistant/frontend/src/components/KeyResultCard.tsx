import { METRIC_TYPE_LABEL } from "@/data/dictionaries";
import type { Artifact } from "@/types";
import { Badge } from "./primitives";

export interface KeyResultData {
  formulation?: string;
  metric_type?: "growth" | "achievement" | "share" | "binary";
  baseline?: number | string | null;
  target?: number | string | null;
  unit?: string;
  owner?: string;
  data_source?: string;
  is_outcome?: boolean;
}

export interface KeyResultCardProps {
  keyResult: Artifact;
  onClick?: () => void;
  highlight?: boolean;
  /** Optional code like "KR-1.1"; caller computes from obj position + kr position. */
  code?: string;
}

function formatValue(v: number | string | null | undefined): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "number") {
    return v
      .toLocaleString("ru-RU", { maximumFractionDigits: 2 })
      .replace(/\s/g, "\u00A0");
  }
  return String(v);
}

export function KeyResultCard({
  keyResult,
  onClick,
  highlight = false,
  code,
}: KeyResultCardProps) {
  const data = keyResult.data_json as KeyResultData;
  const formulation = data.formulation ?? "Без формулировки";
  const unit = data.unit ?? "";
  const baseline = formatValue(data.baseline);
  const target = formatValue(data.target);
  const metricLabel = data.metric_type ? METRIC_TYPE_LABEL[data.metric_type] : null;
  const isOutcome = data.is_outcome !== false; // default true

  return (
    <div
      onClick={onClick}
      className={highlight ? "highlight-once" : ""}
      style={{
        background: "var(--bg-card)",
        borderRadius: "var(--radius-lg)",
        padding: "14px 16px",
        display: "grid",
        gridTemplateColumns: "1fr auto",
        gap: "6px 16px",
        alignItems: "baseline",
        cursor: onClick ? "pointer" : "default",
        transition: "background var(--dur-fast) var(--ease-out)",
      }}
    >
      <div
        style={{
          fontSize: 11,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color: "var(--fg-3)",
          fontWeight: 600,
          gridColumn: "1/-1",
          marginBottom: -2,
          display: "flex",
          gap: 8,
          alignItems: "center",
        }}
      >
        <span>Key Result{code ? ` · ${code}` : ""}</span>
        {metricLabel && (
          <>
            <span>·</span>
            <span style={{ textTransform: "none", letterSpacing: 0, fontWeight: 500 }}>
              {metricLabel}
            </span>
          </>
        )}
      </div>
      <div
        style={{
          fontSize: 15,
          fontWeight: 500,
          color: "var(--fg-1)",
          lineHeight: "22px",
        }}
      >
        {formulation}
      </div>
      <div style={{ justifySelf: "end" }}>
        <Badge status={isOutcome ? "agreed" : "draft"}>
          {isOutcome ? "outcome" : "initiative"}
        </Badge>
      </div>
      <div
        style={{
          gridColumn: "1/-1",
          display: "flex",
          alignItems: "baseline",
          gap: 12,
          fontFamily: "var(--font-mono)",
          fontVariantNumeric: "tabular-nums",
          fontSize: 13,
          color: "var(--fg-2)",
          marginTop: 4,
          flexWrap: "wrap",
        }}
      >
        <span>
          Baseline{" "}
          <b style={{ color: "var(--fg-1)", fontWeight: 500 }}>
            {unit}
            {baseline}
          </b>
        </span>
        <span style={{ color: "var(--fg-muted)" }}>→</span>
        <span>
          Target{" "}
          <b style={{ color: "var(--fg-1)", fontWeight: 500 }}>
            {unit}
            {target}
          </b>
        </span>
        {data.owner && (
          <span style={{ marginLeft: "auto", color: "var(--fg-3)" }}>
            {data.owner}
          </span>
        )}
      </div>
      {data.data_source && (
        <div
          style={{
            gridColumn: "1/-1",
            fontSize: 12,
            color: "var(--fg-3)",
            marginTop: 2,
          }}
        >
          Источник: {data.data_source}
        </div>
      )}
    </div>
  );
}
