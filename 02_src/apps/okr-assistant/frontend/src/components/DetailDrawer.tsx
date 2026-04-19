import type { ReactNode } from "react";
import type { Artifact } from "@/types";
import { ARTIFACT_KIND_LABEL, METRIC_TYPE_LABEL } from "@/data/dictionaries";
import { Icon } from "./primitives";
import type { ObjectiveData } from "./ObjectiveCard";
import type { KeyResultData } from "./KeyResultCard";
import type { ContextData } from "./ContextTab";
import type { CadenceData } from "./CadenceTab";
import type { InitiativeData } from "./InitiativesTab";

export interface DetailDrawerProps {
  artifact: Artifact | null;
  open: boolean;
  onClose: () => void;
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

export function DetailDrawer({ artifact, open, onClose }: DetailDrawerProps) {
  if (!open || !artifact) return null;

  let body: ReactNode = null;
  if (artifact.kind === "objective") {
    body = <ObjectiveDetail artifact={artifact} />;
  } else if (artifact.kind === "key_result") {
    body = <KeyResultDetail artifact={artifact} />;
  } else if (artifact.kind === "context") {
    body = <ContextDetail artifact={artifact} />;
  } else if (artifact.kind === "cadence") {
    body = <CadenceDetail artifact={artifact} />;
  } else if (artifact.kind === "initiative") {
    body = <InitiativeDetail artifact={artifact} />;
  } else {
    body = (
      <RawDetail data={artifact.data_json as Record<string, unknown>} />
    );
  }

  return (
    <div
      onClick={onClose}
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 20,
        background: "rgba(22,20,14,0.18)",
        animation: "fadeIn var(--dur-fast) var(--ease-out)",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: "absolute",
          right: 0,
          top: 0,
          bottom: 0,
          width: "min(560px, 90%)",
          background: "var(--bg-surface)",
          boxShadow: "var(--shadow-lg)",
          display: "flex",
          flexDirection: "column",
          overflowY: "auto",
          animation: "slideInRight var(--dur-med) var(--ease-out)",
        }}
      >
        <DrawerHeader
          eyebrow={ARTIFACT_KIND_LABEL[artifact.kind] ?? artifact.kind}
          onClose={onClose}
        />
        <div style={{ padding: "6px 28px 28px" }}>{body}</div>
      </div>
    </div>
  );
}

function DrawerHeader({
  eyebrow,
  onClose,
}: {
  eyebrow: string;
  onClose: () => void;
}) {
  return (
    <div
      style={{
        padding: "22px 28px 10px",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-start",
        borderBottom: "1px solid var(--neutral-100)",
        marginBottom: 10,
      }}
    >
      <div
        style={{
          fontSize: 11,
          color: "var(--fg-3)",
          textTransform: "uppercase",
          letterSpacing: "0.08em",
          fontWeight: 600,
        }}
      >
        {eyebrow}
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Закрыть"
        style={{
          width: 28,
          height: 28,
          border: "none",
          borderRadius: 6,
          background: "transparent",
          color: "var(--fg-3)",
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name="x" size={16} />
      </button>
    </div>
  );
}

function DDRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <div
        style={{
          fontSize: 11,
          color: "var(--fg-3)",
          textTransform: "uppercase",
          letterSpacing: "0.08em",
          fontWeight: 600,
          marginBottom: 6,
        }}
      >
        {label}
      </div>
      <div style={{ fontSize: 14, lineHeight: "20px", color: "var(--fg-1)" }}>
        {children}
      </div>
    </div>
  );
}

function ObjectiveDetail({ artifact }: { artifact: Artifact }) {
  const data = artifact.data_json as ObjectiveData;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div
        style={{
          fontSize: 22,
          fontWeight: 600,
          lineHeight: "30px",
          letterSpacing: "-0.01em",
          color: "var(--fg-1)",
          fontFamily: "var(--font-display)",
        }}
      >
        {data.title ?? "—"}
      </div>
      {data.description && (
        <DDRow label="Описание">{data.description}</DDRow>
      )}
      {data.rationale && <DDRow label="Обоснование">{data.rationale}</DDRow>}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
        {data.owner && <DDRow label="Владелец">{data.owner}</DDRow>}
        {data.priority_link && (
          <DDRow label="Приоритет контекста">{data.priority_link}</DDRow>
        )}
      </div>
    </div>
  );
}

function KeyResultDetail({ artifact }: { artifact: Artifact }) {
  const data = artifact.data_json as KeyResultData;
  const unit = data.unit ?? "";
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div
        style={{
          fontSize: 20,
          fontWeight: 600,
          lineHeight: "28px",
          letterSpacing: "-0.005em",
          color: "var(--fg-1)",
          fontFamily: "var(--font-display)",
        }}
      >
        {data.formulation ?? "—"}
      </div>

      <div
        style={{
          background: "var(--neutral-50)",
          borderRadius: "var(--radius-md)",
          padding: "14px 16px",
          display: "flex",
          gap: 20,
          justifyContent: "space-between",
          fontFamily: "var(--font-mono)",
          fontVariantNumeric: "tabular-nums",
          fontSize: 13,
        }}
      >
        <Stat label="Baseline" value={`${unit}${fmt(data.baseline)}`} muted />
        <Stat label="Target" value={`${unit}${fmt(data.target)}`} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
        {data.metric_type && (
          <DDRow label="Тип метрики">
            {METRIC_TYPE_LABEL[data.metric_type]}
          </DDRow>
        )}
        {data.owner && <DDRow label="Владелец">{data.owner}</DDRow>}
        {data.data_source && (
          <DDRow label="Источник данных">{data.data_source}</DDRow>
        )}
        <DDRow label="Формат">
          {data.is_outcome === false ? "initiative-style" : "outcome"}
        </DDRow>
      </div>
    </div>
  );
}

function ContextDetail({ artifact }: { artifact: Artifact }) {
  const data = artifact.data_json as ContextData;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {data.mission && <DDRow label="Миссия">{data.mission}</DDRow>}
      {data.priorities && data.priorities.length > 0 && (
        <DDRow label="Приоритеты">
          <BulletList items={data.priorities} />
        </DDRow>
      )}
      {data.constraints && data.constraints.length > 0 && (
        <DDRow label="Ограничения">
          <BulletList items={data.constraints} />
        </DDRow>
      )}
      {data.stakeholders && data.stakeholders.length > 0 && (
        <DDRow label="Стейкхолдеры">
          <BulletList items={data.stakeholders} />
        </DDRow>
      )}
    </div>
  );
}

function CadenceDetail({ artifact }: { artifact: Artifact }) {
  const data = artifact.data_json as CadenceData;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {data.frequency && <DDRow label="Частота">{data.frequency}</DDRow>}
      {data.format && <DDRow label="Формат">{data.format}</DDRow>}
      {data.participants && data.participants.length > 0 && (
        <DDRow label="Участники">
          <BulletList items={data.participants} />
        </DDRow>
      )}
      {data.escalation_criteria && data.escalation_criteria.length > 0 && (
        <DDRow label="Критерии эскалации">
          <BulletList items={data.escalation_criteria} />
        </DDRow>
      )}
    </div>
  );
}

function InitiativeDetail({ artifact }: { artifact: Artifact }) {
  const data = artifact.data_json as InitiativeData;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div
        style={{
          fontSize: 18,
          fontWeight: 600,
          color: "var(--fg-1)",
          lineHeight: "26px",
        }}
      >
        {data.title ?? "—"}
      </div>
      {data.description && <DDRow label="Описание">{data.description}</DDRow>}
    </div>
  );
}

function RawDetail({ data }: { data: Record<string, unknown> }) {
  return (
    <pre
      style={{
        fontFamily: "var(--font-mono)",
        fontSize: 12,
        color: "var(--fg-2)",
        background: "var(--neutral-50)",
        padding: 12,
        borderRadius: 6,
        overflow: "auto",
      }}
    >
      {JSON.stringify(data, null, 2)}
    </pre>
  );
}

function Stat({
  label,
  value,
  muted,
}: {
  label: string;
  value: string;
  muted?: boolean;
}) {
  return (
    <div>
      <div
        style={{
          fontSize: 10.5,
          color: "var(--fg-3)",
          textTransform: "uppercase",
          letterSpacing: "0.08em",
          fontWeight: 600,
          marginBottom: 2,
        }}
      >
        {label}
      </div>
      <div
        style={{
          fontSize: 16,
          fontWeight: muted ? 400 : 600,
          color: muted ? "var(--fg-2)" : "var(--fg-1)",
        }}
      >
        {value}
      </div>
    </div>
  );
}

function BulletList({ items }: { items: string[] }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {items.map((item, i) => (
        <div
          key={i}
          style={{
            display: "flex",
            gap: 10,
            alignItems: "flex-start",
            fontSize: 14,
            lineHeight: "20px",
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
