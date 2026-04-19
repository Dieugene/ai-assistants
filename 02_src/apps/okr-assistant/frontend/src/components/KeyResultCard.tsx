import type { Artifact, ArtifactStatus, KeyResultData as KeyResultDataT } from "@/types";
import { STATUS_BADGE_MAP, STATUS_LABELS } from "@/data/dictionaries";
import { Avatar, Badge, EditableText, InlineNumber, initialsOf } from "./primitives";

const STATUS_CYCLE: ArtifactStatus[] = ["draft", "progress", "done", "risk"];
function nextStatus(s: ArtifactStatus | undefined): ArtifactStatus {
  const current: ArtifactStatus = s ?? "progress";
  const idx = STATUS_CYCLE.indexOf(current);
  return STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length] ?? "progress";
}

// Re-export so existing modules still resolve `./KeyResultCard`.`KeyResultData`.
export type KeyResultData = KeyResultDataT;

export interface KeyResultCardProps {
  keyResult: Artifact;
  onClick?: () => void;
  onOpen?: () => void;
  onEditField?: (patch: Record<string, unknown>) => void | Promise<void>;
  highlight?: boolean;
  /** Optional code like "KR-1.1"; caller computes from obj + kr position. */
  code?: string;
}

function progressColor(status: string): string {
  switch (status) {
    case "done":
      return "var(--status-done-fg)";
    case "risk":
      return "var(--status-risk-fg)";
    case "draft":
      return "var(--neutral-300)";
    default:
      return "var(--primary-500)";
  }
}

function clampPct(v: number | null | undefined): number {
  if (typeof v !== "number" || Number.isNaN(v)) return 0;
  return Math.max(0, Math.min(100, v));
}

export function KeyResultCard({
  keyResult,
  onClick,
  onEditField,
  highlight = false,
  code,
}: KeyResultCardProps) {
  const data = keyResult.data_json as KeyResultData;
  const formulation = data.formulation ?? "";
  const unit = data.unit ?? "";
  const status = data.status ?? "progress";
  const owner = data.owner ?? "";
  const source = data.data_source ?? "";
  const isInitiative = data.is_outcome === false;
  const progress = clampPct(data.progress ?? null);

  const edit = onEditField
    ? (patch: Record<string, unknown>) => onEditField(patch)
    : undefined;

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
      {/* Eyebrow */}
      <div
        style={{
          fontSize: 11,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color: "var(--fg-3)",
          fontWeight: 600,
          gridColumn: "1/-1",
          marginBottom: -2,
        }}
      >
        Key Result{code ? ` · ${code}` : ""}
      </div>

      {/* Formulation */}
      <EditableText
        value={formulation}
        onChange={edit ? (next) => edit({ formulation: next }) : undefined}
        multiline
        placeholder="сформулируйте Key Result"
        style={{
          fontSize: 14.5,
          fontWeight: 500,
          color: "var(--fg-1)",
          lineHeight: "22px",
        }}
      />

      {/* Status badge (+ optional initiative outline chip) */}
      <div
        style={{
          justifySelf: "end",
          display: "inline-flex",
          alignItems: "center",
          gap: 8,
        }}
      >
        {isInitiative && (
          <span
            style={{
              fontWeight: 500,
              fontSize: 11,
              padding: "1px 8px",
              borderRadius: 999,
              border: "1px solid var(--neutral-200)",
              color: "var(--fg-3)",
              background: "transparent",
            }}
          >
            initiative
          </span>
        )}
        {edit ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              edit({ status: nextStatus(status) });
            }}
            aria-label="Сменить статус"
            title="Сменить статус"
            style={{
              padding: 0,
              border: "none",
              background: "transparent",
              cursor: "pointer",
              display: "inline-flex",
            }}
          >
            <Badge status={STATUS_BADGE_MAP[status]}>
              {STATUS_LABELS[status]}
            </Badge>
          </button>
        ) : (
          <Badge status={STATUS_BADGE_MAP[status]}>
            {STATUS_LABELS[status]}
          </Badge>
        )}
      </div>

      {/* Metric trio */}
      <div
        style={{
          gridColumn: "1/-1",
          display: "grid",
          gridAutoFlow: "column",
          gridAutoColumns: "minmax(0, 1fr)",
          gap: 16,
          alignItems: "center",
          marginTop: 6,
        }}
      >
        <MetricCell label="BASELINE">
          <InlineNumber
            value={data.baseline ?? ""}
            prefix={unit || undefined}
            onChange={edit ? (n) => edit({ baseline: n }) : undefined}
            placeholder="—"
            width={96}
          />
        </MetricCell>
        <Arrow />
        <MetricCell label="ТЕКУЩЕЕ">
          <InlineNumber
            value={data.current ?? ""}
            prefix={unit || undefined}
            onChange={edit ? (n) => edit({ current: n }) : undefined}
            placeholder="—"
            width={96}
          />
        </MetricCell>
        <Arrow />
        <MetricCell label="ЦЕЛЬ">
          <InlineNumber
            value={data.target ?? ""}
            prefix={unit || undefined}
            onChange={edit ? (n) => edit({ target: n }) : undefined}
            placeholder="—"
            width={96}
          />
        </MetricCell>
      </div>

      {/* Progress bar */}
      <div
        style={{
          gridColumn: "1/-1",
          height: 3,
          background: "var(--neutral-150, var(--neutral-200))",
          borderRadius: 2,
          overflow: "hidden",
          marginTop: 10,
        }}
      >
        <span
          style={{
            display: "block",
            height: "100%",
            background: progressColor(status),
            borderRadius: 2,
            width: `${Math.min(100, Math.max(4, progress))}%`,
            transition: "width var(--dur-slow) var(--ease-out)",
          }}
        />
      </div>

      {/* Owner + source */}
      <div
        style={{
          gridColumn: "1/-1",
          display: "flex",
          gap: 16,
          marginTop: 8,
          alignItems: "center",
          fontSize: 12.5,
          color: "var(--fg-3)",
          flexWrap: "wrap",
        }}
      >
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            minWidth: 0,
          }}
        >
          <Avatar glyph={initialsOf(owner)} size={22} tone="neutral" />
          <EditableText
            value={owner}
            onChange={edit ? (next) => edit({ owner: next }) : undefined}
            placeholder="владелец"
            style={{ fontSize: 13, color: "var(--fg-2)" }}
          />
        </span>
        <span
          style={{
            display: "inline-flex",
            alignItems: "baseline",
            gap: 6,
            minWidth: 0,
          }}
        >
          <span style={{ color: "var(--fg-muted)" }}>Источник:</span>
          <EditableText
            value={source}
            onChange={edit ? (next) => edit({ data_source: next }) : undefined}
            placeholder="источник данных"
            style={{ fontSize: 13, color: "var(--fg-2)" }}
          />
        </span>
      </div>
    </div>
  );
}

function MetricCell({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 2,
        minWidth: 0,
      }}
    >
      <span
        style={{
          fontSize: 10,
          color: "var(--fg-3)",
          textTransform: "uppercase",
          letterSpacing: "0.08em",
          fontWeight: 600,
        }}
      >
        {label}
      </span>
      <span style={{ fontSize: 14, color: "var(--fg-1)" }}>{children}</span>
    </div>
  );
}

function Arrow() {
  return (
    <span
      aria-hidden
      style={{
        color: "var(--neutral-200)",
        fontSize: 14,
        fontWeight: 500,
        justifySelf: "center",
        alignSelf: "end",
        padding: "0 4px",
        userSelect: "none",
      }}
    >
      →
    </span>
  );
}
