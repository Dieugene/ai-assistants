/* global React, Button, Icon, Badge, USERS, LEVEL_LABEL */

const ContourList = ({ contours, currentUser, onOpen, onNew }) => {
  const mine = contours;
  const empty = mine.length === 0;

  return (
    <main style={{ flex: 1, overflowY: "auto", padding: "40px 56px 72px" }}>
      <div style={{ maxWidth: 1080, margin: "0 auto" }}>
        <div style={{ marginBottom: 10 }}>
          <div style={{ fontSize: 11, color: "var(--fg-3)", textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 600, marginBottom: 8 }}>
            {currentUser.role}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 16 }}>
            <h1 style={{
              fontFamily: "var(--font-display)", fontSize: 28, fontWeight: 600,
              color: "var(--fg-1)", letterSpacing: "-0.015em", margin: 0,
            }}>
              Мои контуры OKR
            </h1>
            {!empty && (
              <Button variant="primary" leftIcon="plus" onClick={onNew}>Новый контур</Button>
            )}
          </div>
          {!empty && (
            <div style={{ fontSize: 14, color: "var(--fg-3)", marginTop: 6 }}>
              {mine.length} {plural(mine.length, "контур", "контура", "контуров")} · последнее обновление — {mine[0].updatedAt}
            </div>
          )}
        </div>

        {empty ? (
          <EmptyState onNew={onNew} />
        ) : (
          <div style={{
            display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
            gap: 16, marginTop: 32,
          }}>
            {mine.map(c => <ContourCard key={c.id} c={c} onOpen={onOpen} />)}
          </div>
        )}
      </div>
    </main>
  );
};

const ContourCard = ({ c, onOpen }) => (
  <div onClick={() => onOpen(c.id)} className="list-card" style={{
    background: "var(--bg-card)", borderRadius: "var(--radius-lg)",
    padding: "20px 22px", cursor: "pointer",
    display: "flex", flexDirection: "column", gap: 14,
    transition: "background var(--dur-fast) var(--ease-out)",
    minHeight: 160,
  }}>
    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
      <span style={{
        fontSize: 11, padding: "2px 8px", borderRadius: 4,
        background: "var(--neutral-100)", color: "var(--fg-2)",
        letterSpacing: "-0.005em", fontWeight: 500,
      }}>{LEVEL_LABEL[c.level] || c.level}</span>
      <span style={{ fontSize: 12, color: "var(--fg-3)", fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums" }}>
        {c.horizon}
      </span>
      <div style={{ flex: 1 }} />
      <Badge status={c.stage} />
    </div>

    <div style={{
      fontSize: 17, fontWeight: 600, color: "var(--fg-1)",
      letterSpacing: "-0.005em", lineHeight: "24px",
      display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden",
    }}>{c.name}</div>

    <div style={{ flex: 1 }} />

    <div style={{
      display: "flex", justifyContent: "space-between", alignItems: "baseline",
      fontSize: 12.5, color: "var(--fg-3)", paddingTop: 10,
      borderTop: "1px solid var(--neutral-100)",
    }}>
      <span>{c.objectives} {plural(c.objectives, "цель", "цели", "целей")} · {c.krs} KR</span>
      <span>{c.updatedAt}</span>
    </div>
  </div>
);

const EmptyState = ({ onNew }) => (
  <div style={{
    marginTop: 64, display: "flex", flexDirection: "column", alignItems: "center",
    textAlign: "center", maxWidth: 460, marginLeft: "auto", marginRight: "auto",
  }}>
    <div style={{
      width: 72, height: 72, marginBottom: 20, display: "flex", alignItems: "center", justifyContent: "center",
      background: "var(--primary-50)", borderRadius: 16,
    }}>
      <Icon name="target" size={28} style={{ color: "var(--primary-700)" }} />
    </div>
    <div style={{
      fontFamily: "var(--font-display)", fontSize: 22, fontWeight: 600,
      color: "var(--fg-1)", letterSpacing: "-0.01em", marginBottom: 8,
    }}>
      Здесь появятся ваши OKR-контуры
    </div>
    <div style={{ fontSize: 14, color: "var(--fg-3)", lineHeight: "22px", marginBottom: 22 }}>
      Создайте первый контур — Cadence поможет сформулировать цели и ключевые результаты за одну рабочую сессию.
    </div>
    <Button variant="primary" size="lg" leftIcon="plus" onClick={onNew}>Создать первый контур</Button>
  </div>
);

const plural = (n, one, few, many) => {
  const abs = Math.abs(n) % 100; const n1 = abs % 10;
  if (abs > 10 && abs < 20) return many;
  if (n1 > 1 && n1 < 5) return few;
  if (n1 === 1) return one;
  return many;
};

window.ContourList = ContourList;
