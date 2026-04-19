import type { Artifact, ArtifactStatus, ObjectiveData as ObjectiveDataT } from "@/types";
import { STATUS_BADGE_MAP, STATUS_LABELS } from "@/data/dictionaries";
import { Badge, EditableText, Icon } from "./primitives";

const STATUS_CYCLE: ArtifactStatus[] = ["draft", "progress", "done", "risk"];
function nextStatus(s: ArtifactStatus | undefined): ArtifactStatus {
  const current: ArtifactStatus = s ?? "progress";
  const idx = STATUS_CYCLE.indexOf(current);
  return STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length] ?? "progress";
}

// Re-export for components that still import `ObjectiveData` from this module.
export type ObjectiveData = ObjectiveDataT;

export interface ObjectiveCardProps {
  objective: Artifact;
  /** Click anywhere on the card — e.g. select/highlight. */
  onClick?: () => void;
  /** Explicit "open detail drawer" action. Fired from a dedicated affordance. */
  onOpen?: () => void;
  /** Invoked by inline editors; supplying it makes texts editable. */
  onEditField?: (
    patch: Record<string, unknown>,
  ) => void | Promise<void>;
  highlight?: boolean;
  /** Short code for display, e.g. "O-1". Caller computes from position. */
  code?: string;
  /** Number of KRs bound to this objective. */
  krCount?: number;
}

/**
 * daysLeft — rough days remaining until the end of a horizon string
 * ("Q1 2026", "H1 2026", "2026") or a plain ISO date. Returns null if
 * the input cannot be parsed — caller should hide the label in that case.
 *
 * Horizons map to the LAST day of the period in the year present in the
 * string. If no year is supplied, current year is used.
 */
export function daysLeft(horizonOrDate: string | undefined | null): number | null {
  if (!horizonOrDate) return null;
  const raw = String(horizonOrDate).trim();
  if (raw.length === 0) return null;

  // Try ISO-first (YYYY-MM-DD or full ISO)
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw);
  if (isoMatch && isoMatch[1] && isoMatch[2] && isoMatch[3]) {
    const d = new Date(
      Number(isoMatch[1]),
      Number(isoMatch[2]) - 1,
      Number(isoMatch[3]),
    );
    return diffDays(d);
  }

  // Quarter / half-year markers: "Q1 2026", "Q2-2026", "H1 2026", "Q4 2025"
  const quarterMatch = /\b([QH])\s*([1-4])\s*[-\s]?\s*(\d{4})?/i.exec(raw);
  if (quarterMatch) {
    const kind = (quarterMatch[1] ?? "Q").toUpperCase();
    const num = Number(quarterMatch[2]);
    const year = quarterMatch[3]
      ? Number(quarterMatch[3])
      : new Date().getFullYear();
    if (!Number.isFinite(num) || !Number.isFinite(year)) return null;
    let endMonth: number; // 0-based index of the last included month
    let endDay: number;
    if (kind === "Q") {
      // Q1→Mar 31, Q2→Jun 30, Q3→Sep 30, Q4→Dec 31
      endMonth = num * 3 - 1;
      endDay = [31, 30, 30, 31][num - 1] ?? 30;
    } else {
      // H1→Jun 30, H2→Dec 31
      endMonth = num === 1 ? 5 : 11;
      endDay = num === 1 ? 30 : 31;
    }
    return diffDays(new Date(year, endMonth, endDay));
  }

  // Plain year: "2026"
  const yearMatch = /^\s*(\d{4})\s*$/.exec(raw);
  if (yearMatch && yearMatch[1]) {
    return diffDays(new Date(Number(yearMatch[1]), 11, 31));
  }

  return null;
}

function diffDays(target: Date): number {
  const now = new Date();
  const msPerDay = 1000 * 60 * 60 * 24;
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((target.getTime() - startOfDay.getTime()) / msPerDay);
  return diff;
}

export function ObjectiveCard({
  objective,
  onClick,
  onOpen,
  onEditField,
  highlight = false,
  code,
  krCount,
}: ObjectiveCardProps) {
  const data = objective.data_json as ObjectiveData;
  const title = data.title ?? "";
  const description = data.description ?? "";
  const owner = data.owner;
  const team = data.team;
  const status = data.status ?? "progress";
  const progress = typeof data.progress === "number" ? data.progress : null;
  const days = daysLeft(data.deadline);

  const eyebrowTail = team ?? owner ?? "—";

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
        padding: "20px 24px 20px 28px",
        position: "relative",
        display: "flex",
        flexDirection: "column",
        gap: 10,
        cursor: onClick ? "pointer" : "default",
        transition: "background var(--dur-fast) var(--ease-out)",
      }}
    >
      {/* Left vertical accent */}
      <span
        style={{
          position: "absolute",
          left: 0,
          top: 10,
          bottom: 10,
          width: 3,
          borderRadius: "0 3px 3px 0",
          background: "var(--primary-500)",
        }}
      />

      {/* Eyebrow */}
      <div
        style={{
          display: "flex",
          gap: 8,
          alignItems: "center",
          fontSize: 11,
          color: "var(--fg-3)",
          textTransform: "uppercase",
          letterSpacing: "0.08em",
          fontWeight: 600,
        }}
      >
        <span>Objective{code ? ` · ${code}` : ""}</span>
        <span>·</span>
        <span>{eyebrowTail}</span>
        {onOpen && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpen();
            }}
            aria-label="Открыть детали"
            title="Открыть детали"
            style={{
              marginLeft: "auto",
              width: 24,
              height: 24,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              background: "transparent",
              border: "none",
              borderRadius: 4,
              color: "var(--fg-3)",
              cursor: "pointer",
            }}
          >
            <Icon name="external-link" size={14} />
          </button>
        )}
      </div>

      {/* Title */}
      <EditableText
        value={title}
        onChange={edit ? (next) => edit({ title: next }) : undefined}
        placeholder="сформулируйте цель"
        style={{
          fontSize: 15,
          fontWeight: 600,
          color: "var(--fg-1)",
          lineHeight: "22px",
          letterSpacing: "-0.005em",
        }}
      />

      {/* Description */}
      <EditableText
        value={description}
        onChange={edit ? (next) => edit({ description: next }) : undefined}
        multiline
        placeholder="добавьте пояснение к цели"
        style={{
          fontSize: 13.5,
          color: "var(--fg-2)",
          lineHeight: "20px",
        }}
      />

      {/* Footer */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          paddingTop: 8,
          borderTop: "1px solid var(--neutral-100)",
          fontSize: 12,
          color: "var(--fg-3)",
          gap: 10,
          flexWrap: "wrap",
        }}
      >
        <span>{typeof krCount === "number" ? krCount : 0} Key Results</span>
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 10,
            marginLeft: "auto",
          }}
        >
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
          {(progress !== null || days !== null) && (
            <span
              className="metric"
              style={{
                fontFamily: "var(--font-mono)",
                fontVariantNumeric: "tabular-nums",
                color: "var(--fg-1)",
                fontWeight: 500,
              }}
            >
              {progress !== null ? `${progress}%` : ""}
              {progress !== null && days !== null ? " · " : ""}
              {days !== null ? `${days} дней осталось` : ""}
            </span>
          )}
        </span>
      </div>

      {/* Priority link chip */}
      {data.priority_link && (
        <span
          style={{
            alignSelf: "flex-start",
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            fontSize: 12,
            padding: "2px 8px",
            borderRadius: 999,
            background: "var(--neutral-50)",
            color: "var(--fg-2)",
          }}
        >
          <Icon name="arrow-left-right" size={12} />
          {data.priority_link}
        </span>
      )}
    </div>
  );
}
