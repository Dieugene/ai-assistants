import type { Artifact } from "@/types";

export interface ObjectiveData {
  title?: string;
  description?: string;
  rationale?: string;
  owner?: string;
  priority_link?: string;
}

export interface ObjectiveCardProps {
  objective: Artifact;
  onClick?: () => void;
  highlight?: boolean;
  /** Short code for display, e.g. "O-1". Caller computes from position. */
  code?: string;
  /** Number of KRs bound to this objective. */
  krCount?: number;
}

export function ObjectiveCard({
  objective,
  onClick,
  highlight = false,
  code,
  krCount,
}: ObjectiveCardProps) {
  const data = objective.data_json as ObjectiveData;
  const title = data.title ?? "Без названия";
  const description = data.description;
  const owner = data.owner;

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
        {owner && (
          <>
            <span>·</span>
            <span
              style={{
                textTransform: "none",
                letterSpacing: 0,
                fontWeight: 500,
              }}
            >
              {owner}
            </span>
          </>
        )}
      </div>
      <div
        style={{
          fontSize: 17,
          fontWeight: 600,
          color: "var(--fg-1)",
          lineHeight: "24px",
          letterSpacing: "-0.005em",
        }}
      >
        {title}
      </div>
      {description && (
        <div
          style={{
            fontSize: 14,
            color: "var(--fg-2)",
            lineHeight: "20px",
          }}
        >
          {description}
        </div>
      )}
      {typeof krCount === "number" && (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            paddingTop: 8,
            borderTop: "1px solid var(--neutral-100)",
            fontSize: 12,
            color: "var(--fg-3)",
          }}
        >
          <span>{krCount} Key Results</span>
          {data.priority_link && (
            <span style={{ color: "var(--fg-accent-2)" }}>
              ↪ {data.priority_link}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
