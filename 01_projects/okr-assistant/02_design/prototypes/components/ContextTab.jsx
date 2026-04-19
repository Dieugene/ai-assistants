/* global React, Icon */

// Inline-editable text block
const EditableText = ({ value, onChange, placeholder, multiline = false, style = {} }) => {
  const ref = React.useRef(null);
  const [editing, setEditing] = React.useState(false);

  const commit = () => {
    setEditing(false);
    const v = ref.current?.innerText?.trim() ?? "";
    if (v !== value) onChange?.(v);
  };

  if (!value && !editing) {
    return (
      <span
        onClick={() => setEditing(true)}
        style={{
          display: "inline-block", fontStyle: "italic", color: "var(--fg-muted)",
          cursor: "text", fontSize: 14, ...style,
        }}
      >{placeholder || "ожидается уточнение…"}</span>
    );
  }

  return (
    <span
      ref={ref}
      contentEditable
      suppressContentEditableWarning
      onFocus={() => setEditing(true)}
      onBlur={commit}
      onKeyDown={e => {
        if (!multiline && e.key === "Enter") { e.preventDefault(); ref.current?.blur(); }
        if (e.key === "Escape") { ref.current?.blur(); }
      }}
      style={{
        display: "inline-block", minWidth: 40, color: "var(--fg-1)",
        cursor: "text", ...style,
      }}
    >{value}</span>
  );
};

const ContextTab = ({ ctx, onChange, onHighlight, highlightKey }) => {
  const setField = (key, val) => onChange({ ...ctx, [key]: val });
  const setList  = (key, idx, val) => {
    const list = [...(ctx[key] || [])];
    list[idx] = val;
    if (!val.trim()) list.splice(idx, 1); // empty -> remove
    onChange({ ...ctx, [key]: list });
  };
  const addToList = key => onChange({ ...ctx, [key]: [...(ctx[key] || []), ""] });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <Section title="Миссия / ключевая задача" hl={highlightKey === "mission"}>
        <EditableText
          value={ctx.mission}
          onChange={v => setField("mission", v)}
          placeholder="Ассистент впишет это по ходу диалога…"
          multiline
          style={{ fontSize: 15, lineHeight: "22px", color: "var(--fg-1)" }}
        />
      </Section>

      <Section title="Стратегические приоритеты" hl={highlightKey === "priorities"}>
        <ListEditor list={ctx.priorities} onEdit={(i, v) => setList("priorities", i, v)} onAdd={() => addToList("priorities")} />
      </Section>

      <Section title="Ключевые ограничения" hl={highlightKey === "constraints"}>
        <ListEditor list={ctx.constraints} onEdit={(i, v) => setList("constraints", i, v)} onAdd={() => addToList("constraints")} />
      </Section>

      <Section title="Стейкхолдеры" hl={highlightKey === "stakeholders"}>
        <ListEditor list={ctx.stakeholders} onEdit={(i, v) => setList("stakeholders", i, v)} onAdd={() => addToList("stakeholders")} />
      </Section>
    </div>
  );
};

const Section = ({ title, children, hl }) => (
  <div className={hl ? "highlight-once" : ""} style={{
    background: "var(--bg-card)", borderRadius: "var(--radius-lg)", padding: "18px 22px",
  }}>
    <div style={{
      fontSize: 11, color: "var(--fg-3)", textTransform: "uppercase",
      letterSpacing: "0.08em", fontWeight: 600, marginBottom: 10,
    }}>{title}</div>
    {children}
  </div>
);

const ListEditor = ({ list = [], onEdit, onAdd }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
    {(list.length ? list : [""]).map((item, i) => (
      <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 14, color: "var(--fg-1)", lineHeight: "22px" }}>
        <span style={{ color: "var(--fg-muted)", flexShrink: 0, marginTop: 2 }}>·</span>
        <EditableText
          value={item}
          onChange={v => onEdit(i, v)}
          placeholder="ожидается уточнение…"
          style={{ flex: 1 }}
        />
      </div>
    ))}
    <button onClick={onAdd} style={{
      alignSelf: "flex-start", marginTop: 2,
      display: "inline-flex", alignItems: "center", gap: 6,
      border: "none", background: "transparent", padding: "4px 0",
      color: "var(--fg-3)", fontSize: 13, fontFamily: "inherit", cursor: "pointer",
    }}>
      <Icon name="plus" size={14} /> Добавить
    </button>
  </div>
);

Object.assign(window, { ContextTab, EditableText });
