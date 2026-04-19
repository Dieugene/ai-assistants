/* global React */

// ---------- Icon (Lucide via CDN, with fallback) ----------
const Icon = ({ name, size = 18, stroke = 1.75, style = {}, ...rest }) => {
  const ref = React.useRef(null);
  React.useEffect(() => {
    if (window.lucide && ref.current) {
      ref.current.innerHTML = "";
      const svg = document.createElement("i");
      svg.setAttribute("data-lucide", name);
      ref.current.appendChild(svg);
      window.lucide.createIcons({ attrs: { width: size, height: size, "stroke-width": stroke } });
    }
  }, [name, size, stroke]);
  return <span ref={ref} style={{ display: "inline-flex", width: size, height: size, ...style }} {...rest} />;
};

// ---------- Button ----------
const Button = ({ variant = "primary", size = "md", leftIcon, rightIcon, children, style, ...rest }) => {
  const sizeS = size === "sm" ? { padding: "6px 12px", fontSize: 13, lineHeight: "20px" }
              : size === "lg" ? { padding: "12px 22px", fontSize: 15, lineHeight: "22px" }
              : { padding: "9px 16px", fontSize: 14, lineHeight: "20px" };
  const vS = variant === "primary" ? { background: "var(--primary-500)", color: "#fff" }
          : variant === "secondary" ? { background: "var(--neutral-100)", color: "var(--fg-1)" }
          : variant === "ghost"     ? { background: "transparent", color: "var(--fg-1)" }
          : variant === "danger"    ? { background: "var(--status-risk-fg)", color: "#fff" }
          : {};
  return (
    <button
      className={`btn btn-${variant}`}
      style={{
        fontFamily: "inherit", border: "none", cursor: "pointer",
        borderRadius: "var(--radius-md)", fontWeight: 500, letterSpacing: "-0.005em",
        transition: "background var(--dur-fast) var(--ease-out)",
        display: "inline-flex", alignItems: "center", gap: 8,
        ...sizeS, ...vS, ...style,
      }}
      {...rest}
    >
      {leftIcon && <Icon name={leftIcon} size={size === "sm" ? 14 : 16} />}
      {children}
      {rightIcon && <Icon name={rightIcon} size={size === "sm" ? 14 : 16} />}
    </button>
  );
};

// ---------- Badge (status pill) ----------
const STATUS_STYLES = {
  draft:    { bg: "var(--status-draft-bg)",    fg: "var(--status-draft-fg)" },
  progress: { bg: "var(--status-progress-bg)", fg: "var(--status-progress-fg)" },
  done:     { bg: "var(--status-done-bg)",     fg: "var(--status-done-fg)" },
  risk:     { bg: "var(--status-risk-bg)",     fg: "var(--status-risk-fg)" },
  exported: { bg: "var(--secondary-50)",       fg: "var(--secondary-700)"    },
  agreed:   { bg: "var(--primary-50)",         fg: "var(--primary-700)"      },
};
const STATUS_LABEL = {
  draft: "Черновик", progress: "В работе", done: "Готово", risk: "Риск",
  exported: "Выгружен", agreed: "Согласован",
};
const Badge = ({ status = "progress", children, withDot = false }) => {
  const s = STATUS_STYLES[status];
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 6,
      padding: "3px 10px", borderRadius: 999, fontSize: 12, fontWeight: 600,
      letterSpacing: "-0.005em",
      background: s.bg, color: s.fg, whiteSpace: "nowrap",
    }}>
      {withDot && <span style={{ width: 6, height: 6, borderRadius: 3, background: s.fg }} />}
      {children ?? STATUS_LABEL[status]}
    </span>
  );
};

// ---------- Avatar ----------
const Avatar = ({ glyph = "C", size = 28, tone = "primary" }) => {
  const bg = tone === "primary" ? "var(--primary-500)" : "var(--neutral-300)";
  return (
    <span style={{
      width: size, height: size, borderRadius: 999, background: bg, color: "#fff",
      display: "inline-flex", alignItems: "center", justifyContent: "center",
      fontWeight: 600, fontSize: size * 0.45, letterSpacing: "-0.01em", flexShrink: 0,
    }}>{glyph}</span>
  );
};

// ---------- Input ----------
const Input = React.forwardRef(({ style, ...rest }, ref) => (
  <input ref={ref} style={{
    fontFamily: "inherit", fontSize: 14, padding: "10px 12px",
    border: "1px solid var(--border-default)", borderRadius: "var(--radius-md)",
    background: "var(--neutral-0)", color: "var(--fg-1)", outline: "none", width: "100%",
    transition: "border-color var(--dur-fast) var(--ease-out), box-shadow var(--dur-fast) var(--ease-out)",
    ...style,
  }} {...rest} />
));

// ---------- Breadcrumb ----------
const Breadcrumb = ({ items = [] }) => (
  <nav style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 13, color: "var(--fg-3)" }}>
    {items.map((it, i) => (
      <React.Fragment key={i}>
        {i > 0 && <span style={{ color: "var(--neutral-300)" }}>/</span>}
        {i === items.length - 1
          ? <span style={{ color: "var(--fg-1)", fontWeight: 500, padding: "4px 6px" }}>{it.label}</span>
          : <a href="#" onClick={e => { e.preventDefault(); it.onClick?.(); }} style={{ color: "var(--fg-3)", textDecoration: "none", padding: "4px 6px", borderRadius: 4 }}>{it.label}</a>}
      </React.Fragment>
    ))}
  </nav>
);

// ---------- Tabs ----------
const Tabs = ({ value, onChange, items = [] }) => (
  <div style={{ display: "flex", gap: 4, borderBottom: "1px solid var(--border-default)", padding: "0 4px" }}>
    {items.map(t => {
      const active = t.value === value;
      return (
        <button key={t.value} onClick={() => onChange(t.value)}
          style={{
            padding: "10px 14px", fontSize: 14, fontWeight: 500, cursor: "pointer",
            border: "none", background: "transparent",
            color: active ? "var(--primary-700)" : "var(--fg-3)",
            borderBottom: `2px solid ${active ? "var(--primary-500)" : "transparent"}`,
            marginBottom: -1,
            transition: "all var(--dur-fast) var(--ease-out)",
            fontFamily: "inherit",
          }}
        >{t.label}</button>
      );
    })}
  </div>
);

Object.assign(window, { Icon, Button, Badge, Avatar, Input, Breadcrumb, Tabs, STATUS_LABEL });
