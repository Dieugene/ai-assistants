import type { CSSProperties, ReactNode } from "react";
import { useState, useEffect } from "react";
import type {
  Artifact,
  ArtifactStatus,
  CadenceData,
  CheckpointData,
  ContextData,
  InitiativeData,
  KeyResultData,
  MetricType,
  ObjectiveData,
} from "@/types";
import {
  ARTIFACT_KIND_LABEL,
  METRIC_TYPES,
  STATUS_BADGE_MAP,
  STATUS_LABELS,
} from "@/data/dictionaries";
import {
  Avatar,
  Badge,
  EditableText,
  Icon,
  InlineNumber,
  SelectBase,
  initialsOf,
} from "./primitives";
import { daysLeft } from "./ObjectiveCard";

/**
 * DetailDrawer — right-hand slide-out with rich, inline-editable content
 * for an artifact (Objective, Key Result, Initiative, Checkpoint, Context,
 * Cadence).  Consumers pass `onEditField` to enable editing; without it
 * text is read-only.
 */
export interface DetailDrawerProps {
  artifact: Artifact | null;
  open: boolean;
  onClose: () => void;
  onEditField?: (
    artifactId: string,
    patch: Record<string, unknown>,
  ) => void | Promise<void>;
  /** All artifacts in the contour, used to cross-reference (e.g. KR list under an Objective). */
  artifacts?: Artifact[];
  /** Navigate to a related artifact in the drawer. */
  onNavigateArtifact?: (artifact: Artifact) => void;
}

const STATUS_OPTIONS: ArtifactStatus[] = ["draft", "progress", "done", "risk"];

export function DetailDrawer({
  artifact,
  open,
  onClose,
  onEditField,
  artifacts,
  onNavigateArtifact,
}: DetailDrawerProps) {
  if (!open || !artifact) return null;

  // Per-artifact edit adapter
  const edit = onEditField
    ? (id: string, patch: Record<string, unknown>) => onEditField(id, patch)
    : undefined;

  let eyebrow: string = ARTIFACT_KIND_LABEL[artifact.kind] ?? artifact.kind;
  let body: ReactNode;

  if (artifact.kind === "objective") {
    const data = artifact.data_json as ObjectiveData;
    const parts: string[] = ["Objective"];
    const code = deriveCodeFromPosition(artifact, artifacts ?? [], "objective");
    if (code) parts.push(code);
    const team = data.team ?? "";
    if (team) parts.push(team);
    eyebrow = parts.join(" · ");
    body = (
      <ObjectiveBody
        artifact={artifact}
        data={data}
        edit={edit}
        artifacts={artifacts ?? []}
        onNavigateArtifact={onNavigateArtifact}
      />
    );
  } else if (artifact.kind === "key_result") {
    const data = artifact.data_json as KeyResultData;
    const parent = (artifacts ?? []).find((a) => a.id === artifact.parent_id);
    const krCode = deriveCodeFromPosition(artifact, artifacts ?? [], "key_result");
    const parentCode = parent
      ? deriveCodeFromPosition(parent, artifacts ?? [], "objective")
      : null;
    eyebrow = `Key Result${krCode ? ` · ${krCode}` : ""}${parentCode ? ` — под ${parentCode}` : ""}`;
    body = <KeyResultBody artifact={artifact} data={data} edit={edit} />;
  } else if (artifact.kind === "initiative") {
    const data = artifact.data_json as InitiativeData;
    eyebrow = "Инициатива";
    body = <InitiativeBody artifact={artifact} data={data} edit={edit} />;
  } else if (artifact.kind === "checkpoint") {
    const data = artifact.data_json as CheckpointData;
    eyebrow = "Чекпоинт";
    body = <CheckpointBody artifact={artifact} data={data} edit={edit} />;
  } else if (artifact.kind === "context") {
    const data = artifact.data_json as ContextData;
    eyebrow = "Контекст";
    body = <ContextBody artifact={artifact} data={data} edit={edit} />;
  } else if (artifact.kind === "cadence") {
    const data = artifact.data_json as CadenceData;
    eyebrow = "Каденция";
    body = <CadenceBody artifact={artifact} data={data} edit={edit} />;
  } else {
    body = <RawDetail data={artifact.data_json} />;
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
        <DrawerHeader eyebrow={eyebrow} onClose={onClose} />
        <div style={{ padding: "6px 28px 28px" }}>{body}</div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Objective                                                          */
/* ------------------------------------------------------------------ */

function ObjectiveBody({
  artifact,
  data,
  edit,
  artifacts,
  onNavigateArtifact,
}: {
  artifact: Artifact;
  data: ObjectiveData;
  edit?: (id: string, patch: Record<string, unknown>) => void | Promise<void>;
  artifacts: Artifact[];
  onNavigateArtifact?: (artifact: Artifact) => void;
}) {
  const status: ArtifactStatus = data.status ?? "progress";
  const owner = data.owner ?? "";
  const progress = typeof data.progress === "number" ? data.progress : null;
  const days = daysLeft(data.deadline);

  const relatedKRs = artifacts
    .filter((a) => a.kind === "key_result" && a.parent_id === artifact.id)
    .sort((a, b) => a.position - b.position);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* Title */}
      <EditableText
        value={data.title ?? ""}
        onChange={edit ? (next) => edit(artifact.id, { title: next }) : undefined}
        multiline
        placeholder="сформулируйте цель"
        style={{
          fontSize: 22,
          fontWeight: 600,
          lineHeight: "30px",
          letterSpacing: "-0.01em",
          color: "var(--fg-1)",
          fontFamily: "var(--font-display)",
        }}
      />

      <DDRow label="Описание">
        <EditableText
          value={data.description ?? ""}
          onChange={
            edit ? (next) => edit(artifact.id, { description: next }) : undefined
          }
          multiline
          placeholder="добавьте пояснение к цели"
          style={{ fontSize: 14, lineHeight: "22px", color: "var(--fg-2)" }}
        />
      </DDRow>

      <DDRow label="Обоснование">
        <EditableText
          value={data.rationale ?? ""}
          onChange={
            edit ? (next) => edit(artifact.id, { rationale: next }) : undefined
          }
          multiline
          placeholder="почему эта цель важна сейчас"
          style={{ fontSize: 14, lineHeight: "22px", color: "var(--fg-2)" }}
        />
      </DDRow>

      <DDRow label="Владелец">
        <div style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
          <Avatar glyph={initialsOf(owner)} size={26} tone="neutral" />
          <EditableText
            value={owner}
            onChange={edit ? (next) => edit(artifact.id, { owner: next }) : undefined}
            placeholder="владелец цели"
            style={{ fontSize: 14, color: "var(--fg-1)" }}
          />
        </div>
      </DDRow>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
        <DDRow label="Статус">
          <StatusPicker
            value={status}
            onChange={
              edit ? (next) => edit(artifact.id, { status: next }) : undefined
            }
          />
        </DDRow>
        <DDRow label="Прогресс">
          <span
            style={{
              display: "inline-flex",
              alignItems: "baseline",
              gap: 6,
              fontFamily: "var(--font-mono)",
              fontVariantNumeric: "tabular-nums",
              color: "var(--fg-1)",
              fontWeight: 500,
              fontSize: 14,
            }}
          >
            <InlineNumber
              value={progress ?? ""}
              onChange={
                edit ? (n) => edit(artifact.id, { progress: n }) : undefined
              }
              suffix="%"
              width={54}
              placeholder="—"
            />
            <span style={{ color: "var(--fg-muted)" }}>·</span>
            <EditableText
              value={data.deadline ?? ""}
              onChange={
                edit
                  ? (next) => edit(artifact.id, { deadline: next })
                  : undefined
              }
              placeholder="дедлайн"
              style={{ fontSize: 14, color: "var(--fg-2)" }}
            />
            {days !== null && (
              <span style={{ color: "var(--fg-3)" }}>
                ({days} дней осталось)
              </span>
            )}
          </span>
        </DDRow>
      </div>

      <DDRow label={`Key Results (${relatedKRs.length})`}>
        {relatedKRs.length === 0 ? (
          <span style={{ color: "var(--fg-muted)", fontStyle: "italic", fontSize: 13.5 }}>
            пока не сформулированы
          </span>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 4 }}>
            {relatedKRs.map((kr, idx) => {
              const krData = kr.data_json as KeyResultData;
              const krStatus = krData.status ?? "progress";
              const code = deriveCodeFromPosition(kr, artifacts, "key_result") ??
                `KR-${idx + 1}`;
              return (
                <button
                  key={kr.id}
                  type="button"
                  onClick={() => onNavigateArtifact?.(kr)}
                  style={{
                    display: "flex",
                    gap: 10,
                    alignItems: "baseline",
                    fontSize: 13.5,
                    padding: "6px 8px",
                    border: "none",
                    borderRadius: 6,
                    background: "transparent",
                    color: "var(--fg-1)",
                    textAlign: "left",
                    cursor: onNavigateArtifact ? "pointer" : "default",
                    fontFamily: "inherit",
                  }}
                >
                  <span
                    style={{
                      fontFamily: "var(--font-mono)",
                      color: "var(--fg-muted)",
                      width: 64,
                      flexShrink: 0,
                    }}
                  >
                    {code}
                  </span>
                  <span style={{ flex: 1 }}>{krData.formulation ?? "—"}</span>
                  <Badge status={STATUS_BADGE_MAP[krStatus]}>
                    {STATUS_LABELS[krStatus]}
                  </Badge>
                </button>
              );
            })}
          </div>
        )}
      </DDRow>

      {data.priority_link && (
        <DDRow label="Приоритет контекста">
          <EditableText
            value={data.priority_link ?? ""}
            onChange={
              edit
                ? (next) => edit(artifact.id, { priority_link: next })
                : undefined
            }
            style={{ fontSize: 14 }}
          />
        </DDRow>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Key Result                                                         */
/* ------------------------------------------------------------------ */

function KeyResultBody({
  artifact,
  data,
  edit,
}: {
  artifact: Artifact;
  data: KeyResultData;
  edit?: (id: string, patch: Record<string, unknown>) => void | Promise<void>;
}) {
  const unit = data.unit ?? "";
  const status: ArtifactStatus = data.status ?? "progress";
  const progress = typeof data.progress === "number" ? data.progress : 0;
  const progColor =
    status === "done"
      ? "var(--status-done-fg)"
      : status === "risk"
        ? "var(--status-risk-fg)"
        : status === "draft"
          ? "var(--neutral-300)"
          : "var(--primary-500)";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <EditableText
        value={data.formulation ?? ""}
        onChange={edit ? (next) => edit(artifact.id, { formulation: next }) : undefined}
        multiline
        placeholder="сформулируйте Key Result"
        style={{
          fontSize: 20,
          fontWeight: 600,
          lineHeight: "28px",
          letterSpacing: "-0.005em",
          color: "var(--fg-1)",
          fontFamily: "var(--font-display)",
        }}
      />

      {/* Stat trio + progress bar */}
      <div
        style={{
          background: "var(--neutral-50)",
          borderRadius: "var(--radius-md)",
          padding: "14px 16px",
        }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr 1fr",
            gap: 16,
            alignItems: "baseline",
          }}
        >
          <StatCell label="Baseline">
            <InlineNumber
              value={data.baseline ?? ""}
              prefix={unit || undefined}
              onChange={
                edit ? (n) => edit(artifact.id, { baseline: n }) : undefined
              }
              placeholder="—"
              width={112}
              style={{ fontSize: 16 }}
            />
          </StatCell>
          <StatCell label="Current">
            <InlineNumber
              value={data.current ?? ""}
              prefix={unit || undefined}
              onChange={
                edit ? (n) => edit(artifact.id, { current: n }) : undefined
              }
              placeholder="—"
              width={112}
              style={{ fontSize: 16 }}
            />
          </StatCell>
          <StatCell label="Target">
            <InlineNumber
              value={data.target ?? ""}
              prefix={unit || undefined}
              onChange={
                edit ? (n) => edit(artifact.id, { target: n }) : undefined
              }
              placeholder="—"
              width={112}
              style={{ fontSize: 16 }}
            />
          </StatCell>
        </div>
        <div
          style={{
            height: 3,
            background: "var(--neutral-200)",
            borderRadius: 2,
            marginTop: 12,
            overflow: "hidden",
          }}
        >
          <span
            style={{
              display: "block",
              height: "100%",
              background: progColor,
              width: `${Math.max(2, Math.min(100, progress))}%`,
              transition: "width var(--dur-slow) var(--ease-out)",
            }}
          />
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
        <DDRow label="Тип метрики">
          {edit ? (
            <SelectBase<MetricType>
              value={(data.metric_type ?? "growth") as MetricType}
              onChange={(next) => edit(artifact.id, { metric_type: next })}
              options={METRIC_TYPES as Array<{ value: MetricType; label: string }>}
              ariaLabel="Тип метрики"
            />
          ) : (
            <span>{data.metric_type ?? "—"}</span>
          )}
        </DDRow>
        <DDRow label="Статус">
          <StatusPicker
            value={status}
            onChange={
              edit ? (next) => edit(artifact.id, { status: next }) : undefined
            }
          />
        </DDRow>
        <DDRow label="Владелец">
          <EditableText
            value={data.owner ?? ""}
            onChange={
              edit ? (next) => edit(artifact.id, { owner: next }) : undefined
            }
            placeholder="владелец KR"
            style={{ fontSize: 14 }}
          />
        </DDRow>
        <DDRow label="Источник данных">
          <EditableText
            value={data.data_source ?? ""}
            onChange={
              edit
                ? (next) => edit(artifact.id, { data_source: next })
                : undefined
            }
            placeholder="BI, CRM, вручную…"
            style={{ fontSize: 14 }}
          />
        </DDRow>
        <DDRow label="Прогресс">
          <span
            style={{
              display: "inline-flex",
              alignItems: "baseline",
              gap: 6,
              fontFamily: "var(--font-mono)",
              fontVariantNumeric: "tabular-nums",
              color: "var(--fg-1)",
              fontWeight: 500,
              fontSize: 14,
            }}
          >
            <InlineNumber
              value={progress ?? ""}
              onChange={
                edit ? (n) => edit(artifact.id, { progress: n }) : undefined
              }
              suffix="%"
              width={54}
              placeholder="—"
            />
          </span>
        </DDRow>
        <DDRow label="Дедлайн">
          <EditableText
            value={data.deadline ?? ""}
            onChange={
              edit ? (next) => edit(artifact.id, { deadline: next }) : undefined
            }
            placeholder="Q1 2026 или 2026-03-31"
            style={{ fontSize: 14 }}
          />
        </DDRow>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Initiative                                                         */
/* ------------------------------------------------------------------ */

function InitiativeBody({
  artifact,
  data,
  edit,
}: {
  artifact: Artifact;
  data: InitiativeData;
  edit?: (id: string, patch: Record<string, unknown>) => void | Promise<void>;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <EditableText
        value={data.title ?? ""}
        onChange={edit ? (next) => edit(artifact.id, { title: next }) : undefined}
        multiline
        placeholder="название инициативы"
        style={{
          fontSize: 18,
          fontWeight: 600,
          lineHeight: "26px",
          color: "var(--fg-1)",
        }}
      />
      <DDRow label="Описание">
        <EditableText
          value={data.description ?? ""}
          onChange={
            edit ? (next) => edit(artifact.id, { description: next }) : undefined
          }
          multiline
          placeholder="что именно делаем"
          style={{ fontSize: 14, lineHeight: "22px", color: "var(--fg-2)" }}
        />
      </DDRow>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
        <DDRow label="Владелец">
          <EditableText
            value={data.owner ?? ""}
            onChange={edit ? (next) => edit(artifact.id, { owner: next }) : undefined}
            placeholder="кто ведёт"
            style={{ fontSize: 14 }}
          />
        </DDRow>
        <DDRow label="Срок">
          <EditableText
            value={data.due ?? ""}
            onChange={edit ? (next) => edit(artifact.id, { due: next }) : undefined}
            placeholder="когда готово"
            style={{ fontSize: 14 }}
          />
        </DDRow>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Checkpoint                                                         */
/* ------------------------------------------------------------------ */

function CheckpointBody({
  artifact,
  data,
  edit,
}: {
  artifact: Artifact;
  data: CheckpointData;
  edit?: (id: string, patch: Record<string, unknown>) => void | Promise<void>;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <DDRow label="Когда">
        <EditableText
          value={data.when ?? ""}
          onChange={edit ? (next) => edit(artifact.id, { when: next }) : undefined}
          placeholder="дата / день недели / время"
          style={{ fontSize: 14 }}
        />
      </DDRow>
      <DDRow label="Что">
        <EditableText
          value={data.what ?? ""}
          onChange={edit ? (next) => edit(artifact.id, { what: next }) : undefined}
          multiline
          placeholder="повестка чекпоинта"
          style={{ fontSize: 14, lineHeight: "22px" }}
        />
      </DDRow>
      <DDRow label="Кто">
        <CommaSeparatedList
          value={data.who ?? []}
          onChange={edit ? (next) => edit(artifact.id, { who: next }) : undefined}
          placeholder="имена через запятую"
        />
      </DDRow>
      <DDRow label="Формат">
        <EditableText
          value={data.format ?? ""}
          onChange={edit ? (next) => edit(artifact.id, { format: next }) : undefined}
          placeholder="синхронно/асинхронно, длительность"
          style={{ fontSize: 14 }}
        />
      </DDRow>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Context                                                            */
/* ------------------------------------------------------------------ */

function ContextBody({
  artifact,
  data,
  edit,
}: {
  artifact: Artifact;
  data: ContextData;
  edit?: (id: string, patch: Record<string, unknown>) => void | Promise<void>;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <DDRow label="Миссия">
        <EditableText
          value={data.mission ?? ""}
          onChange={edit ? (next) => edit(artifact.id, { mission: next }) : undefined}
          multiline
          placeholder="ключевая задача на горизонт"
          style={{ fontSize: 15, lineHeight: "22px", color: "var(--fg-1)" }}
        />
      </DDRow>
      <DDRow label="Приоритеты">
        <BulletListEditable
          value={data.priorities ?? []}
          onChange={edit ? (next) => edit(artifact.id, { priorities: next }) : undefined}
        />
      </DDRow>
      <DDRow label="Ограничения">
        <BulletListEditable
          value={data.constraints ?? []}
          onChange={edit ? (next) => edit(artifact.id, { constraints: next }) : undefined}
        />
      </DDRow>
      <DDRow label="Стейкхолдеры">
        <BulletListEditable
          value={data.stakeholders ?? []}
          onChange={edit ? (next) => edit(artifact.id, { stakeholders: next }) : undefined}
        />
      </DDRow>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Cadence                                                            */
/* ------------------------------------------------------------------ */

function CadenceBody({
  artifact,
  data,
  edit,
}: {
  artifact: Artifact;
  data: CadenceData;
  edit?: (id: string, patch: Record<string, unknown>) => void | Promise<void>;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <DDRow label="Частота">
        <EditableText
          value={data.frequency ?? ""}
          onChange={
            edit ? (next) => edit(artifact.id, { frequency: next }) : undefined
          }
          placeholder="еженедельно / ежемесячно"
          style={{ fontSize: 14 }}
        />
      </DDRow>
      <DDRow label="Формат">
        <EditableText
          value={data.format ?? ""}
          onChange={
            edit ? (next) => edit(artifact.id, { format: next }) : undefined
          }
          placeholder="синхронно, асинхронно, смешанно"
          style={{ fontSize: 14 }}
        />
      </DDRow>
      <DDRow label="Участники">
        <BulletListEditable
          value={data.participants ?? []}
          onChange={
            edit
              ? (next) => edit(artifact.id, { participants: next })
              : undefined
          }
        />
      </DDRow>
      <DDRow label="Критерии эскалации">
        <BulletListEditable
          value={data.escalation_criteria ?? []}
          onChange={
            edit
              ? (next) => edit(artifact.id, { escalation_criteria: next })
              : undefined
          }
        />
      </DDRow>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Shared primitives                                                  */
/* ------------------------------------------------------------------ */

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

function DDRow({
  label,
  children,
  style,
}: {
  label: string;
  children: ReactNode;
  style?: CSSProperties;
}) {
  return (
    <div style={style}>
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

function StatCell({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <span
        style={{
          fontSize: 10.5,
          color: "var(--fg-3)",
          textTransform: "uppercase",
          letterSpacing: "0.08em",
          fontWeight: 600,
        }}
      >
        {label}
      </span>
      <span style={{ fontSize: 16, color: "var(--fg-1)" }}>{children}</span>
    </div>
  );
}

/** Clickable row of status badges; the active one has opacity 1, others 0.5. */
function StatusPicker({
  value,
  onChange,
}: {
  value: ArtifactStatus;
  onChange?: (next: ArtifactStatus) => void;
}) {
  return (
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
      {STATUS_OPTIONS.map((s) => {
        const active = s === value;
        return (
          <button
            key={s}
            type="button"
            onClick={onChange ? () => onChange(s) : undefined}
            disabled={!onChange}
            style={{
              padding: 0,
              border: "none",
              background: "transparent",
              cursor: onChange ? "pointer" : "default",
              opacity: active ? 1 : 0.5,
              transition: "opacity var(--dur-fast)",
            }}
          >
            <Badge status={STATUS_BADGE_MAP[s]}>{STATUS_LABELS[s]}</Badge>
          </button>
        );
      })}
    </div>
  );
}

/** Inline list editable as a single comma-separated text field. */
function CommaSeparatedList({
  value,
  onChange,
  placeholder,
}: {
  value: string[];
  onChange?: (next: string[]) => void;
  placeholder?: string;
}) {
  const [draft, setDraft] = useState<string>(() => value.join(", "));

  useEffect(() => {
    setDraft(value.join(", "));
  }, [value]);

  const commit = () => {
    if (!onChange) return;
    const parts = draft
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    onChange(parts);
  };

  if (!onChange) {
    if (value.length === 0) {
      return (
        <span style={{ color: "var(--fg-muted)", fontStyle: "italic", fontSize: 13.5 }}>
          {placeholder ?? "—"}
        </span>
      );
    }
    return <span>{value.join(", ")}</span>;
  }

  return (
    <input
      type="text"
      value={draft}
      placeholder={placeholder}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          (e.currentTarget as HTMLInputElement).blur();
        } else if (e.key === "Escape") {
          e.preventDefault();
          setDraft(value.join(", "));
          (e.currentTarget as HTMLInputElement).blur();
        }
      }}
      style={{
        width: "100%",
        fontFamily: "inherit",
        fontSize: 14,
        padding: "6px 8px",
        border: "1px solid var(--border-default)",
        borderRadius: "var(--radius-md)",
        background: "var(--neutral-0)",
        color: "var(--fg-1)",
        outline: "none",
      }}
    />
  );
}

/** Read-only bulleted list; if `onChange` is supplied, items become editable. */
function BulletListEditable({
  value,
  onChange,
}: {
  value: string[];
  onChange?: (next: string[]) => void;
}) {
  if (!onChange) {
    if (value.length === 0) {
      return (
        <span style={{ color: "var(--fg-muted)", fontStyle: "italic", fontSize: 13.5 }}>
          не задано
        </span>
      );
    }
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {value.map((item, i) => (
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
            <span
              style={{
                color: "var(--fg-muted)",
                flexShrink: 0,
                marginTop: 2,
              }}
            >
              ·
            </span>
            <span style={{ flex: 1 }}>{item}</span>
          </div>
        ))}
      </div>
    );
  }

  const setAt = (idx: number, next: string) => {
    const list = [...value];
    list[idx] = next;
    onChange(list.filter((s) => s.trim().length > 0));
  };

  const remove = (idx: number) => {
    const list = value.filter((_, i) => i !== idx);
    onChange(list);
  };

  const append = () => {
    onChange([...value, ""]);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {value.map((item, i) => (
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
          <span style={{ flex: 1 }}>
            <EditableText
              value={item}
              onChange={(next) => setAt(i, next)}
              multiline
              placeholder="—"
            />
          </span>
          <button
            type="button"
            onClick={() => remove(i)}
            aria-label="Удалить пункт"
            style={{
              border: "none",
              background: "transparent",
              color: "var(--fg-3)",
              cursor: "pointer",
              padding: "0 4px",
            }}
          >
            <Icon name="x" size={12} />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={append}
        style={{
          alignSelf: "flex-start",
          border: "1px dashed var(--neutral-200)",
          background: "transparent",
          color: "var(--fg-3)",
          padding: "4px 10px",
          borderRadius: 6,
          cursor: "pointer",
          fontFamily: "inherit",
          fontSize: 12.5,
        }}
      >
        + добавить
      </button>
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

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

/**
 * Compute a human code ("O-1", "KR-1.1") from an artifact's position.
 * Mirrors the logic in TreeTab: objectives are numbered by their sorted
 * position; key_results are numbered by (parent index).(kr index).
 */
function deriveCodeFromPosition(
  artifact: Artifact,
  all: Artifact[],
  kind: "objective" | "key_result",
): string | null {
  if (kind === "objective") {
    const objectives = all
      .filter((a) => a.kind === "objective")
      .sort((a, b) => a.position - b.position);
    const idx = objectives.findIndex((a) => a.id === artifact.id);
    if (idx === -1) return null;
    return `O-${idx + 1}`;
  }
  if (kind === "key_result") {
    if (!artifact.parent_id) return null;
    const objectives = all
      .filter((a) => a.kind === "objective")
      .sort((a, b) => a.position - b.position);
    const oIdx = objectives.findIndex((a) => a.id === artifact.parent_id);
    if (oIdx === -1) return null;
    const siblings = all
      .filter((a) => a.kind === "key_result" && a.parent_id === artifact.parent_id)
      .sort((a, b) => a.position - b.position);
    const kIdx = siblings.findIndex((a) => a.id === artifact.id);
    if (kIdx === -1) return null;
    return `KR-${oIdx + 1}.${kIdx + 1}`;
  }
  return null;
}
