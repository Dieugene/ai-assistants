import type { ReactNode } from "react";
import type { Artifact } from "@/types";

export interface CadenceData {
  frequency?: string;
  format?: string;
  participants?: string[];
  escalation_criteria?: string[];
}

export interface CadenceTabProps {
  cadence: Artifact | null;
}

export function CadenceTab({ cadence }: CadenceTabProps) {
  if (!cadence) {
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
        Каденция ещё не зафиксирована. Ассистент предложит её в фазе «Каденция».
      </div>
    );
  }

  const data = cadence.data_json as CadenceData;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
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
          Ритм работы
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "18px 32px",
          }}
        >
          <Field label="Частота чекинов">
            <Value>{data.frequency ?? "—"}</Value>
          </Field>
          <Field label="Формат встреч">
            <Value>{data.format ?? "—"}</Value>
          </Field>
        </div>
      </div>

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
            marginBottom: 10,
          }}
        >
          Участники
        </div>
        <BulletList items={data.participants} />
      </div>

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
            marginBottom: 10,
          }}
        >
          Критерии эскалации
        </div>
        <BulletList items={data.escalation_criteria} />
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

function Value({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        fontSize: 14,
        lineHeight: "20px",
        color: "var(--fg-1)",
      }}
    >
      {children}
    </div>
  );
}

function BulletList({ items }: { items?: string[] }) {
  if (!items || items.length === 0) {
    return (
      <span
        style={{
          display: "inline-block",
          fontStyle: "italic",
          color: "var(--fg-muted)",
          fontSize: 14,
        }}
      >
        не задано
      </span>
    );
  }
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {items.map((item, i) => (
        <div
          key={i}
          style={{
            display: "flex",
            gap: 10,
            alignItems: "flex-start",
            fontSize: 14,
            color: "var(--fg-1)",
            lineHeight: "22px",
          }}
        >
          <span style={{ color: "var(--fg-muted)", flexShrink: 0, marginTop: 2 }}>
            ·
          </span>
          <span style={{ flex: 1 }}>{item}</span>
        </div>
      ))}
    </div>
  );
}
