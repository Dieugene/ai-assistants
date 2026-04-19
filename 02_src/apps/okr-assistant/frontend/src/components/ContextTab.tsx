import type { CSSProperties, ReactNode } from "react";
import type { Artifact } from "@/types";
import { EditableText, Icon } from "./primitives";

export interface ContextData {
  mission?: string;
  priorities?: string[];
  constraints?: string[];
  stakeholders?: string[];
}

export interface ContextTabProps {
  context: Artifact | null;
  editField?: (artifactId: string, patch: Record<string, unknown>) => Promise<void>;
  highlight?: boolean;
}

type ListKey = "priorities" | "constraints" | "stakeholders";

export function ContextTab({ context, editField, highlight = false }: ContextTabProps) {
  if (!context) {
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
        Контекст ещё не задан. Расскажите ассистенту в чате о миссии и
        приоритетах.
      </div>
    );
  }

  const data: ContextData = (context.data_json as ContextData) ?? {};

  const setField = (patch: Partial<ContextData>): void => {
    void editField?.(context.id, patch);
  };

  const setList = (key: ListKey, list: string[]): void => {
    // Remove empty trailing entries only (keep intermediate blanks while editing)
    const cleaned = list.filter((item, i) =>
      i === list.length - 1 ? item.trim().length > 0 : true,
    );
    setField({ [key]: cleaned } as Partial<ContextData>);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <Section title="Миссия / ключевая задача" hl={highlight}>
        <EditableText
          value={data.mission ?? ""}
          onChange={(next) => setField({ mission: next })}
          multiline
          placeholder="опишите в двух фразах миссию этой единицы на горизонте"
          style={{ fontSize: 15, lineHeight: "22px", color: "var(--fg-1)" }}
        />
      </Section>

      <Section title="Стратегические приоритеты">
        <ListEditor
          items={data.priorities ?? []}
          onChange={(list) => setList("priorities", list)}
          disabled={!editField}
        />
      </Section>

      <Section title="Ключевые ограничения">
        <ListEditor
          items={data.constraints ?? []}
          onChange={(list) => setList("constraints", list)}
          disabled={!editField}
        />
      </Section>

      <Section title="Стейкхолдеры">
        <ListEditor
          items={data.stakeholders ?? []}
          onChange={(list) => setList("stakeholders", list)}
          disabled={!editField}
        />
      </Section>
    </div>
  );
}

interface SectionProps {
  title: string;
  children: ReactNode;
  hl?: boolean;
  style?: CSSProperties;
}

function Section({ title, children, hl, style }: SectionProps) {
  return (
    <div
      className={hl ? "highlight-once" : ""}
      style={{
        background: "var(--bg-card)",
        borderRadius: "var(--radius-lg)",
        padding: "18px 22px",
        ...style,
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
        {title}
      </div>
      {children}
    </div>
  );
}

interface ListEditorProps {
  items: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
  placeholder?: string;
}

export function ListEditor({
  items,
  onChange,
  disabled = false,
  placeholder = "ожидается уточнение…",
}: ListEditorProps) {
  const display = items.length > 0 ? items : [""];

  const editAt = (i: number, val: string): void => {
    const next = [...items];
    // If the array is empty but we have a placeholder slot, treat edits as appends.
    if (items.length === 0) {
      if (val.trim().length === 0) return;
      onChange([val]);
      return;
    }
    next[i] = val;
    // Drop the entry if the user cleared it entirely.
    if (val.trim().length === 0) {
      next.splice(i, 1);
    }
    onChange(next);
  };

  const addRow = (): void => {
    onChange([...items, ""]);
  };

  const removeAt = (i: number): void => {
    const next = items.filter((_, idx) => idx !== i);
    onChange(next);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {display.map((item, i) => (
        <div
          key={i}
          className="list-editor-row"
          style={{
            display: "flex",
            gap: 10,
            alignItems: "flex-start",
            fontSize: 14,
            color: "var(--fg-1)",
            lineHeight: "22px",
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
          <EditableText
            value={item}
            onChange={disabled ? undefined : (v) => editAt(i, v)}
            placeholder={placeholder}
            style={{ flex: 1 }}
          />
          {!disabled && items.length > 0 && (
            <button
              type="button"
              className="list-editor-remove"
              aria-label="Удалить"
              onClick={() => removeAt(i)}
              style={{
                background: "transparent",
                border: "none",
                color: "var(--fg-muted)",
                cursor: "pointer",
                padding: "2px 4px",
                display: "inline-flex",
                alignItems: "center",
                opacity: 0,
                transition: "opacity var(--dur-fast) var(--ease-out)",
              }}
            >
              <Icon name="x" size={14} />
            </button>
          )}
        </div>
      ))}
      {!disabled && (
        <button
          type="button"
          onClick={addRow}
          style={{
            alignSelf: "flex-start",
            marginTop: 2,
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            border: "none",
            background: "transparent",
            padding: "4px 0",
            color: "var(--fg-3)",
            fontSize: 13,
            fontFamily: "inherit",
            cursor: "pointer",
          }}
        >
          <Icon name="plus" size={14} /> Добавить
        </button>
      )}
    </div>
  );
}
