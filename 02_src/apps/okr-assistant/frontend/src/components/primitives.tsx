import {
  type ButtonHTMLAttributes,
  type CSSProperties,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
  forwardRef,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  icons as lucideIcons,
  type LucideIcon,
  type LucideProps,
} from "lucide-react";

/* ------------------------------------------------------------------
   Icon — thin wrapper over lucide-react that preserves the `name`
   ergonomics of the prototype (<Icon name="check" />).

   Pass any valid lucide kebab-case or PascalCase name. If the name
   is unknown, we render nothing (silent — matches prototype behavior).
------------------------------------------------------------------ */
export type IconName = keyof typeof lucideIcons;

function toPascalCase(name: string): string {
  return name
    .split(/[-_]/g)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
}

export interface IconProps extends Omit<LucideProps, "ref"> {
  name: string;
}

export const Icon = ({ name, size = 18, strokeWidth = 1.75, ...rest }: IconProps) => {
  const pascal = toPascalCase(name);
  const Component = (lucideIcons as Record<string, LucideIcon>)[pascal];
  if (!Component) return null;
  return <Component size={size} strokeWidth={strokeWidth} {...rest} />;
};

/* ------------------------------------------------------------------
   Button
------------------------------------------------------------------ */
export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  leftIcon?: string;
  rightIcon?: string;
}

function buttonSizeStyles(size: ButtonSize): CSSProperties {
  if (size === "sm") return { padding: "6px 12px", fontSize: 13, lineHeight: "20px" };
  if (size === "lg") return { padding: "12px 22px", fontSize: 15, lineHeight: "22px" };
  return { padding: "9px 16px", fontSize: 14, lineHeight: "20px" };
}

function buttonVariantStyles(variant: ButtonVariant): CSSProperties {
  switch (variant) {
    case "primary":
      return { background: "var(--primary-500)", color: "#fff" };
    case "secondary":
      return { background: "var(--neutral-100)", color: "var(--fg-1)" };
    case "ghost":
      return { background: "transparent", color: "var(--fg-1)" };
    case "danger":
      return { background: "var(--status-risk-fg)", color: "#fff" };
  }
}

export const Button = ({
  variant = "primary",
  size = "md",
  leftIcon,
  rightIcon,
  children,
  style,
  className,
  ...rest
}: ButtonProps) => {
  const iconSize = size === "sm" ? 14 : 16;
  return (
    <button
      className={`btn btn-${variant}${className ? " " + className : ""}`}
      style={{
        fontFamily: "inherit",
        border: "none",
        cursor: "pointer",
        borderRadius: "var(--radius-md)",
        fontWeight: 500,
        letterSpacing: "-0.005em",
        transition: "background var(--dur-fast) var(--ease-out)",
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        ...buttonSizeStyles(size),
        ...buttonVariantStyles(variant),
        ...style,
      }}
      {...rest}
    >
      {leftIcon && <Icon name={leftIcon} size={iconSize} />}
      {children}
      {rightIcon && <Icon name={rightIcon} size={iconSize} />}
    </button>
  );
};

/* ------------------------------------------------------------------
   IconButton — square ghost button for toolbar actions
------------------------------------------------------------------ */
export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  iconName: string;
  iconSize?: number;
  label?: string;
}

export const IconButton = ({
  iconName,
  iconSize = 18,
  label,
  style,
  className,
  ...rest
}: IconButtonProps) => (
  <button
    aria-label={label}
    title={label}
    className={`ghost-btn${className ? " " + className : ""}`}
    style={{
      width: 32,
      height: 32,
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      borderRadius: "var(--radius-md)",
      border: "none",
      background: "transparent",
      color: "var(--fg-2)",
      cursor: "pointer",
      transition: "background var(--dur-fast) var(--ease-out)",
      ...style,
    }}
    {...rest}
  >
    <Icon name={iconName} size={iconSize} />
  </button>
);

/* ------------------------------------------------------------------
   Badge — status pill
------------------------------------------------------------------ */
export type BadgeStatus =
  | "draft"
  | "progress"
  | "done"
  | "risk"
  | "exported"
  | "agreed";

const STATUS_STYLES: Record<BadgeStatus, { bg: string; fg: string }> = {
  draft: { bg: "var(--status-draft-bg)", fg: "var(--status-draft-fg)" },
  progress: { bg: "var(--status-progress-bg)", fg: "var(--status-progress-fg)" },
  done: { bg: "var(--status-done-bg)", fg: "var(--status-done-fg)" },
  risk: { bg: "var(--status-risk-bg)", fg: "var(--status-risk-fg)" },
  exported: { bg: "var(--secondary-50)", fg: "var(--secondary-700)" },
  agreed: { bg: "var(--primary-50)", fg: "var(--primary-700)" },
};

export const STATUS_LABEL: Record<BadgeStatus, string> = {
  draft: "Черновик",
  progress: "В работе",
  done: "Готово",
  risk: "Риск",
  exported: "Выгружен",
  agreed: "Согласован",
};

export interface BadgeProps {
  status?: BadgeStatus;
  children?: ReactNode;
  withDot?: boolean;
}

export const Badge = ({ status = "progress", children, withDot = false }: BadgeProps) => {
  const s = STATUS_STYLES[status];
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        padding: "3px 10px",
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
        letterSpacing: "-0.005em",
        background: s.bg,
        color: s.fg,
        whiteSpace: "nowrap",
      }}
    >
      {withDot && (
        <span
          style={{
            width: 6,
            height: 6,
            borderRadius: 3,
            background: s.fg,
          }}
        />
      )}
      {children ?? STATUS_LABEL[status]}
    </span>
  );
};

/* ------------------------------------------------------------------
   Avatar
------------------------------------------------------------------ */
export interface AvatarProps {
  glyph?: string;
  size?: number;
  tone?: "primary" | "neutral";
}

export const Avatar = ({ glyph = "C", size = 28, tone = "primary" }: AvatarProps) => {
  const bg = tone === "primary" ? "var(--primary-500)" : "var(--neutral-300)";
  return (
    <span
      style={{
        width: size,
        height: size,
        borderRadius: 999,
        background: bg,
        color: "#fff",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        fontWeight: 600,
        fontSize: size * 0.45,
        letterSpacing: "-0.01em",
        flexShrink: 0,
      }}
    >
      {glyph}
    </span>
  );
};

/* ------------------------------------------------------------------
   Input
------------------------------------------------------------------ */
export type InputProps = InputHTMLAttributes<HTMLInputElement>;

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ style, ...rest }, ref) => (
    <input
      ref={ref}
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
  ),
);
Input.displayName = "Input";

/* ------------------------------------------------------------------
   Textarea
------------------------------------------------------------------ */
export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement>;

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ style, ...rest }, ref) => (
    <textarea
      ref={ref}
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
        lineHeight: "20px",
        resize: "vertical",
        transition:
          "border-color var(--dur-fast) var(--ease-out), box-shadow var(--dur-fast) var(--ease-out)",
        ...style,
      }}
      {...rest}
    />
  ),
);
Textarea.displayName = "Textarea";

/* ------------------------------------------------------------------
   Card — flat card surface
------------------------------------------------------------------ */
export interface CardProps {
  children?: ReactNode;
  style?: CSSProperties;
  className?: string;
  onClick?: () => void;
}

export const Card = ({ children, style, className, onClick }: CardProps) => (
  <div
    className={className}
    onClick={onClick}
    style={{
      background: "var(--bg-card)",
      border: "1px solid var(--border-default)",
      borderRadius: "var(--radius-lg)",
      padding: 16,
      ...style,
    }}
  >
    {children}
  </div>
);

/* ------------------------------------------------------------------
   Breadcrumb
------------------------------------------------------------------ */
export interface BreadcrumbItem {
  label: string;
  onClick?: () => void;
}

export const Breadcrumb = ({ items = [] }: { items: BreadcrumbItem[] }) => (
  <nav
    style={{
      display: "flex",
      gap: 6,
      alignItems: "center",
      fontSize: 13,
      color: "var(--fg-3)",
    }}
  >
    {items.map((it, i) => (
      <span key={i} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
        {i > 0 && <span style={{ color: "var(--neutral-300)" }}>/</span>}
        {i === items.length - 1 ? (
          <span style={{ color: "var(--fg-1)", fontWeight: 500, padding: "4px 6px" }}>
            {it.label}
          </span>
        ) : (
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              it.onClick?.();
            }}
            style={{
              color: "var(--fg-3)",
              textDecoration: "none",
              padding: "4px 6px",
              borderRadius: 4,
            }}
          >
            {it.label}
          </a>
        )}
      </span>
    ))}
  </nav>
);

/* ------------------------------------------------------------------
   Tabs
------------------------------------------------------------------ */
export interface TabItem<V extends string = string> {
  value: V;
  label: string;
}

export interface TabsProps<V extends string = string> {
  value: V;
  onChange: (value: V) => void;
  items: TabItem<V>[];
}

export function Tabs<V extends string = string>({
  value,
  onChange,
  items,
}: TabsProps<V>) {
  return (
    <div
      style={{
        display: "flex",
        gap: 4,
        borderBottom: "1px solid var(--border-default)",
        padding: "0 4px",
      }}
    >
      {items.map((t) => {
        const active = t.value === value;
        return (
          <button
            key={t.value}
            onClick={() => onChange(t.value)}
            style={{
              padding: "10px 14px",
              fontSize: 14,
              fontWeight: 500,
              cursor: "pointer",
              border: "none",
              background: "transparent",
              color: active ? "var(--primary-700)" : "var(--fg-3)",
              borderBottom: `2px solid ${active ? "var(--primary-500)" : "transparent"}`,
              marginBottom: -1,
              transition: "all var(--dur-fast) var(--ease-out)",
              fontFamily: "inherit",
            }}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------
   EditableText — contentEditable with commit on blur / Enter,
   cancel on Escape. Read-only span when `onChange` is omitted.

   - Enter commits (without Shift). Shift+Enter inserts a newline
     (only in multiline mode).
   - Escape reverts to last committed value.
   - Empty value shows `placeholder` in muted color.
------------------------------------------------------------------ */
export interface EditableTextProps {
  value: string | number;
  onChange?: (next: string) => void;
  multiline?: boolean;
  placeholder?: string;
  style?: CSSProperties;
  className?: string;
  ariaLabel?: string;
}

export const EditableText = ({
  value,
  onChange,
  multiline = false,
  placeholder,
  style,
  className,
  ariaLabel,
}: EditableTextProps) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const committedRef = useRef<string>(String(value ?? ""));
  const [isEmpty, setIsEmpty] = useState<boolean>(
    () => String(value ?? "").length === 0,
  );

  // Sync external value → DOM (only when not focused, to avoid stealing caret)
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const active = document.activeElement === el;
    const next = String(value ?? "");
    committedRef.current = next;
    if (!active) {
      if (el.textContent !== next) el.textContent = next;
      setIsEmpty(next.length === 0);
    }
  }, [value]);

  if (!onChange) {
    const text = String(value ?? "");
    return (
      <span
        className={className}
        style={{
          color: text.length === 0 ? "var(--fg-muted)" : "inherit",
          whiteSpace: multiline ? "pre-wrap" : "normal",
          ...style,
        }}
      >
        {text.length === 0 ? placeholder ?? "" : text}
      </span>
    );
  }

  const commit = () => {
    const el = ref.current;
    if (!el) return;
    const next = el.textContent ?? "";
    if (next !== committedRef.current) {
      committedRef.current = next;
      onChange(next);
    }
    setIsEmpty(next.length === 0);
  };

  const cancel = () => {
    const el = ref.current;
    if (!el) return;
    el.textContent = committedRef.current;
    setIsEmpty(committedRef.current.length === 0);
    el.blur();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter") {
      if (multiline && e.shiftKey) {
        // Allow newline in multiline mode with Shift+Enter
        return;
      }
      e.preventDefault();
      (e.currentTarget as HTMLDivElement).blur();
    } else if (e.key === "Escape") {
      e.preventDefault();
      cancel();
    }
  };

  const handleInput = () => {
    const el = ref.current;
    if (!el) return;
    setIsEmpty((el.textContent ?? "").length === 0);
  };

  return (
    <div
      ref={ref}
      role="textbox"
      aria-label={ariaLabel}
      aria-multiline={multiline}
      contentEditable
      suppressContentEditableWarning
      className={className}
      onBlur={commit}
      onInput={handleInput}
      onKeyDown={handleKeyDown}
      data-placeholder={placeholder ?? ""}
      style={{
        minHeight: multiline ? 44 : 20,
        padding: "2px 6px",
        margin: "-2px -6px",
        borderRadius: 4,
        outline: "none",
        whiteSpace: multiline ? "pre-wrap" : "normal",
        wordBreak: "break-word",
        cursor: "text",
        color: isEmpty ? "var(--fg-muted)" : "inherit",
        ...style,
      }}
    >
      {isEmpty ? placeholder ?? "" : String(value ?? "")}
    </div>
  );
};

/* ------------------------------------------------------------------
   InlineNumber — compact inline input for numeric values with
   optional prefix (e.g. "₽", "$") and suffix (e.g. "%").

   Uses text type internally so an empty intermediate value doesn't
   break state; parses via parseFloat on commit.
------------------------------------------------------------------ */
export interface InlineNumberProps {
  value: number | string;
  onChange?: (next: number) => void;
  prefix?: string;
  suffix?: string;
  width?: number;
  placeholder?: string;
  ariaLabel?: string;
  style?: CSSProperties;
}

export const InlineNumber = ({
  value,
  onChange,
  prefix,
  suffix,
  width,
  placeholder,
  ariaLabel,
  style,
}: InlineNumberProps) => {
  const [draft, setDraft] = useState<string>(() =>
    value === undefined || value === null ? "" : String(value),
  );

  useEffect(() => {
    setDraft(value === undefined || value === null ? "" : String(value));
  }, [value]);

  const baseStyle: CSSProperties = {
    fontFamily: "var(--font-mono)",
    fontVariantNumeric: "tabular-nums lining-nums",
    fontSize: 13,
  };

  if (!onChange) {
    return (
      <span style={{ ...baseStyle, ...style }}>
        {prefix ?? ""}
        {value}
        {suffix ?? ""}
      </span>
    );
  }

  const commit = () => {
    const parsed = parseFloat(draft.replace(",", "."));
    if (!Number.isNaN(parsed)) {
      onChange(parsed);
    } else {
      // Revert draft to previous value if parse failed
      setDraft(value === undefined || value === null ? "" : String(value));
    }
  };

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "baseline",
        gap: 2,
        ...baseStyle,
        ...style,
      }}
    >
      {prefix && <span style={{ color: "var(--fg-muted)" }}>{prefix}</span>}
      <input
        type="text"
        aria-label={ariaLabel}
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
            setDraft(value === undefined || value === null ? "" : String(value));
            (e.currentTarget as HTMLInputElement).blur();
          }
        }}
        style={{
          width: width ?? "100%",
          minWidth: 0,
          fontFamily: "inherit",
          fontSize: "inherit",
          fontVariantNumeric: "inherit",
          color: "var(--fg-1)",
          background: "transparent",
          border: "1px solid transparent",
          borderRadius: 4,
          padding: "1px 4px",
          textAlign: "right",
          outline: "none",
          transition:
            "background var(--dur-fast) var(--ease-out), border-color var(--dur-fast) var(--ease-out)",
        }}
      />
      {suffix && <span style={{ color: "var(--fg-muted)" }}>{suffix}</span>}
    </span>
  );
};

/* ------------------------------------------------------------------
   SelectBase — stylish native <select>
------------------------------------------------------------------ */
export interface SelectOption<V extends string = string> {
  value: V;
  label: string;
}

export interface SelectBaseProps<V extends string = string>
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "value" | "onChange"> {
  value: V;
  onChange: (next: V) => void;
  options: SelectOption<V>[];
  ariaLabel?: string;
}

export function SelectBase<V extends string = string>({
  value,
  onChange,
  options,
  ariaLabel,
  style,
  ...rest
}: SelectBaseProps<V>) {
  return (
    <select
      value={value}
      aria-label={ariaLabel}
      onChange={(e) => onChange(e.target.value as V)}
      style={{
        fontFamily: "inherit",
        fontSize: 13,
        padding: "6px 28px 6px 10px",
        border: "1px solid var(--border-default)",
        borderRadius: "var(--radius-md)",
        background: "var(--neutral-50)",
        color: "var(--fg-1)",
        outline: "none",
        cursor: "pointer",
        appearance: "none",
        WebkitAppearance: "none",
        MozAppearance: "none",
        backgroundImage:
          "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23565246' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><polyline points='6 9 12 15 18 9'/></svg>\")",
        backgroundRepeat: "no-repeat",
        backgroundPosition: "right 8px center",
        backgroundSize: "12px 12px",
        ...style,
      }}
      {...rest}
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}

/* ------------------------------------------------------------------
   RadioRow — pill-toggle group for choosing one of several options
------------------------------------------------------------------ */
export interface RadioRowProps<V extends string = string> {
  value: V;
  onChange: (next: V) => void;
  options: SelectOption<V>[];
  ariaLabel?: string;
  style?: CSSProperties;
}

export function RadioRow<V extends string = string>({
  value,
  onChange,
  options,
  ariaLabel,
  style,
}: RadioRowProps<V>) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      style={{ display: "inline-flex", flexWrap: "wrap", gap: 6, ...style }}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.value)}
            style={{
              padding: "5px 12px",
              fontSize: 13,
              fontWeight: 500,
              fontFamily: "inherit",
              borderRadius: 999,
              border: `1px solid ${active ? "var(--primary-500)" : "var(--neutral-200)"}`,
              background: active ? "var(--primary-50)" : "var(--neutral-50)",
              color: active ? "var(--primary-700)" : "var(--fg-2)",
              cursor: "pointer",
              transition: "all var(--dur-fast) var(--ease-out)",
              letterSpacing: "-0.005em",
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------
   initialsOf — compute a two-letter uppercase glyph for an avatar.
     "Елена Иванова" → "ЕИ"
     "admin"        → "A"
     ""             → "?"
------------------------------------------------------------------ */
export function initialsOf(displayName: string): string {
  const trimmed = (displayName ?? "").trim();
  if (trimmed.length === 0) return "?";
  const parts = trimmed.split(/\s+/);
  const first = parts[0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1] ?? "" : "";
  const a = first.charAt(0);
  const b = last.charAt(0);
  return (a + b).toUpperCase();
}
