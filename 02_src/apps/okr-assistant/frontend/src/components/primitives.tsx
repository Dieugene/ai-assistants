import {
  type ButtonHTMLAttributes,
  type CSSProperties,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
  forwardRef,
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
