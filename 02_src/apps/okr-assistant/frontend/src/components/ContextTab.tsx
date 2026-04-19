import type { CSSProperties, ReactNode } from "react";
import type { Artifact, Contour } from "@/types";
import { LEVEL_LABEL } from "@/data/dictionaries";

export interface ContextData {
  mission?: string;
  priorities?: string[];
  constraints?: string[];
  stakeholders?: string[];
}

export interface ContextTabProps {
  context: Artifact | null;
  contour: Contour;
  highlight?: boolean;
}

export function ContextTab({ context, contour, highlight = false }: ContextTabProps) {
  const data: ContextData = (context?.data_json as ContextData) ?? {};

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <HeaderCard contour={contour} />

      {!context ? (
        <PlaceholderCard />
      ) : (
        <>
          <Section title="Миссия / ключевая задача" hl={highlight}>
            {data.mission ? (
              <p
                style={{
                  fontSize: 15,
                  lineHeight: "22px",
                  color: "var(--fg-1)",
                }}
              >
                {data.mission}
              </p>
            ) : (
              <EmptyInline text="ассистент впишет по ходу диалога" />
            )}
          </Section>

          <Section title="Стратегические приоритеты">
            <BulletList items={data.priorities} />
          </Section>

          <Section title="Ключевые ограничения">
            <BulletList items={data.constraints} />
          </Section>

          <Section title="Стейкхолдеры">
            <BulletList items={data.stakeholders} />
          </Section>
        </>
      )}
    </div>
  );
}

function HeaderCard({ contour }: { contour: Contour }) {
  return (
    <div
      style={{
        display: "inline-flex",
        alignSelf: "flex-start",
        padding: "10px 16px",
        borderRadius: "var(--radius-md)",
        background: "var(--neutral-0)",
        border: "1px dashed var(--neutral-300)",
        fontSize: 12,
        color: "var(--fg-3)",
        letterSpacing: "-0.005em",
      }}
    >
      <span style={{ fontWeight: 600, color: "var(--fg-1)", marginRight: 8 }}>
        {contour.title}
      </span>
      <span>
        · уровень «{LEVEL_LABEL[contour.level] ?? contour.level}» ·{" "}
        {contour.horizon}
      </span>
    </div>
  );
}

function PlaceholderCard() {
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
      Контекст ещё не задан — ассистент соберёт его в ходе диалога.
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

function EmptyInline({ text }: { text: string }) {
  return (
    <span
      style={{
        display: "inline-block",
        fontStyle: "italic",
        color: "var(--fg-muted)",
        fontSize: 14,
      }}
    >
      {text}
    </span>
  );
}

function BulletList({ items }: { items?: string[] }) {
  if (!items || items.length === 0) {
    return <EmptyInline text="ожидается уточнение…" />;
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
