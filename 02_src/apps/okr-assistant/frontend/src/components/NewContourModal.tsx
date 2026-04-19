import { useEffect, useState, type ChangeEvent, type ReactNode } from "react";
import type { Contour, Level } from "@/types";
import { LEVELS, USERS } from "@/data/dictionaries";
import { api } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { Button, Icon } from "./primitives";

const HORIZON_PRESETS: Array<{ id: string; label: string; value: string }> = [
  { id: "q1-26", label: "Q1 2026", value: "Q1 2026" },
  { id: "q2-26", label: "Q2 2026", value: "Q2 2026" },
  { id: "h1-26", label: "H1 2026", value: "H1 2026" },
  { id: "y-26", label: "2026", value: "2026" },
  { id: "custom", label: "Произвольный…", value: "" },
];

export interface NewContourModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (contour: Contour) => void;
}

export function NewContourModal({
  open,
  onClose,
  onCreated,
}: NewContourModalProps) {
  const { user } = useAuth();
  const [level, setLevel] = useState<Level>("team");
  const [horizonPreset, setHorizonPreset] = useState<string>("q1-26");
  const [customFrom, setCustomFrom] = useState<string>("");
  const [customTo, setCustomTo] = useState<string>("");
  const [title, setTitle] = useState<string>("");
  const [ownerId, setOwnerId] = useState<number>(() => user?.id ?? USERS[0]?.id ?? 1);
  const [busy, setBusy] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setLevel("team");
      setHorizonPreset("q1-26");
      setCustomFrom("");
      setCustomTo("");
      setTitle("");
      setOwnerId(user?.id ?? USERS[0]?.id ?? 1);
      setBusy(false);
      setError(null);
    }
  }, [open, user?.id]);

  if (!open) return null;

  const horizonValue: string =
    horizonPreset === "custom"
      ? customFrom && customTo
        ? `${customFrom} – ${customTo}`
        : ""
      : HORIZON_PRESETS.find((h) => h.id === horizonPreset)?.value ?? "";

  const canCreate = title.trim().length > 0 && horizonValue.length > 0 && !busy;

  const handleCreate = async (): Promise<void> => {
    if (!canCreate) return;
    setBusy(true);
    setError(null);
    try {
      // NOTE: `ownerId` is intentionally not sent — backend derives owner
      // from the JWT token. The picker is a UX affordance; delegating
      // ownership to another user is a post-POC feature.
      const contour = await api.createContour(level, horizonValue, title.trim());
      onCreated(contour);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <div
      onClick={() => (!busy ? onClose() : undefined)}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(22,20,14,0.4)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
        animation: "fadeIn var(--dur-fast) var(--ease-out)",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "var(--neutral-0)",
          borderRadius: "var(--radius-xl)",
          padding: "24px 28px 22px",
          boxShadow: "var(--shadow-lg)",
          width: 560,
          maxWidth: "calc(100vw - 48px)",
          position: "relative",
          display: "flex",
          flexDirection: "column",
          gap: 18,
        }}
      >
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          aria-label="Закрыть"
          style={{
            position: "absolute",
            top: 14,
            right: 14,
            width: 28,
            height: 28,
            borderRadius: 6,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "var(--fg-3)",
            cursor: busy ? "not-allowed" : "pointer",
            background: "transparent",
            border: "none",
          }}
        >
          <Icon name="x" size={16} />
        </button>

        <div>
          <div
            style={{
              fontSize: 18,
              fontWeight: 600,
              color: "var(--fg-1)",
              letterSpacing: "-0.005em",
            }}
          >
            Новый контур OKR
          </div>
          <div style={{ fontSize: 13, color: "var(--fg-3)", marginTop: 4 }}>
            Определите уровень, горизонт и владельца — детали уточните в диалоге
            с Cadence.
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          <Field label="Уровень">
            <SelectBase
              value={level}
              onChange={(e) => setLevel(e.target.value as Level)}
            >
              {LEVELS.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </SelectBase>
          </Field>
          <Field label="Горизонт">
            <SelectBase
              value={horizonPreset}
              onChange={(e) => setHorizonPreset(e.target.value)}
            >
              {HORIZON_PRESETS.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.label}
                </option>
              ))}
            </SelectBase>
          </Field>
        </div>

        {horizonPreset === "custom" && (
          <div
            style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}
          >
            <Field label="Начало">
              <InputBase
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
              />
            </Field>
            <Field label="Окончание">
              <InputBase
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
              />
            </Field>
          </div>
        )}

        <Field label="Название контура">
          <InputBase
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="например, «Продуктовая команда, Q1 2026»"
            autoFocus
          />
        </Field>

        <Field label="Владелец">
          <SelectBase
            value={String(ownerId)}
            onChange={(e) => setOwnerId(Number(e.target.value))}
          >
            {USERS.map((u) => (
              <option key={u.id} value={u.id}>
                {u.display_name}
              </option>
            ))}
          </SelectBase>
        </Field>

        {error && (
          <div
            style={{
              background: "var(--status-risk-bg)",
              color: "var(--status-risk-fg)",
              padding: "10px 14px",
              borderRadius: "var(--radius-md)",
              fontSize: 13.5,
            }}
          >
            {error}
          </div>
        )}

        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            gap: 10,
            marginTop: 2,
          }}
        >
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Отмена
          </Button>
          <Button
            variant="primary"
            onClick={() => void handleCreate()}
            disabled={!canCreate}
            style={!canCreate ? { opacity: 0.5, cursor: "not-allowed" } : undefined}
          >
            {busy ? "Создаю…" : "Создать и открыть"}
          </Button>
        </div>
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
          marginBottom: 6,
        }}
      >
        {label}
      </div>
      {children}
    </div>
  );
}

function InputBase(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const { style, ...rest } = props;
  return (
    <input
      style={{
        fontFamily: "inherit",
        fontSize: 14,
        padding: "10px 12px",
        border: "1px solid var(--border-default)",
        borderRadius: "var(--radius-md)",
        background: "var(--neutral-0)",
        color: "var(--fg-1)",
        outline: "none",
        width: "100%",
        transition:
          "border-color var(--dur-fast) var(--ease-out), box-shadow var(--dur-fast) var(--ease-out)",
        ...style,
      }}
      {...rest}
    />
  );
}

function SelectBase({
  value,
  onChange,
  children,
}: {
  value: string;
  onChange: (e: ChangeEvent<HTMLSelectElement>) => void;
  children: ReactNode;
}) {
  return (
    <select
      value={value}
      onChange={onChange}
      style={{
        fontFamily: "inherit",
        fontSize: 14,
        padding: "10px 12px",
        border: "1px solid var(--border-default)",
        borderRadius: "var(--radius-md)",
        background: "var(--neutral-0)",
        color: "var(--fg-1)",
        outline: "none",
        width: "100%",
        cursor: "pointer",
      }}
    >
      {children}
    </select>
  );
}
