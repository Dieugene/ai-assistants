/* global React, Button, USERS */

const Login = ({ onLogin, showDemoHint = true }) => {
  const [login, setLogin] = React.useState("");
  const [pass, setPass]   = React.useState("");
  const [err, setErr]     = React.useState(null);

  const submit = (e) => {
    e?.preventDefault?.();
    const u = Object.values(USERS).find(u => u.login === login.trim() && u.pass === pass);
    if (u) { setErr(null); onLogin(u.id); }
    else { setErr("Неверный логин или пароль."); }
  };

  return (
    <div style={{
      minHeight: "100vh", background: "var(--bg-app)",
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 24,
    }}>
      <form onSubmit={submit} style={{
        width: 360, display: "flex", flexDirection: "column", gap: 22,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
          <span style={{ width: 12, height: 12, background: "var(--primary-500)", borderRadius: 3 }} />
          <span style={{
            fontFamily: "var(--font-display)", fontSize: 22, fontWeight: 600,
            color: "var(--fg-1)", letterSpacing: "-0.015em",
          }}>Cadence</span>
        </div>
        <div style={{ marginBottom: 2 }}>
          <div style={{ fontFamily: "var(--font-display)", fontSize: 24, fontWeight: 600, color: "var(--fg-1)", letterSpacing: "-0.015em", marginBottom: 6 }}>
            Вход в рабочее пространство
          </div>
          <div style={{ fontSize: 14, color: "var(--fg-3)", lineHeight: "20px" }}>
            OKR-ассистент для командных и функциональных лидеров.
          </div>
        </div>

        <LoginField label="Логин">
          <LoginInput value={login} onChange={e => setLogin(e.target.value)} autoFocus autoComplete="username" />
        </LoginField>
        <LoginField label="Пароль">
          <LoginInput type="password" value={pass} onChange={e => setPass(e.target.value)} autoComplete="current-password" />
        </LoginField>

        {err && (
          <div style={{
            fontSize: 13, color: "var(--status-risk-fg)", background: "var(--status-risk-bg)",
            padding: "8px 12px", borderRadius: 8,
          }}>{err}</div>
        )}

        <Button variant="primary" size="lg" type="submit" style={{ justifyContent: "center" }}>
          Войти
        </Button>

        {showDemoHint && (
          <div style={{
            fontSize: 12, color: "var(--fg-muted)", lineHeight: "18px", marginTop: 4,
            paddingTop: 14, borderTop: "1px dashed var(--neutral-200)",
          }}>
            Тестовые аккаунты: <span style={{ fontFamily: "var(--font-mono)" }}>user1</span> · <span style={{ fontFamily: "var(--font-mono)" }}>user2</span> · <span style={{ fontFamily: "var(--font-mono)" }}>user3</span>, пароль <span style={{ fontFamily: "var(--font-mono)" }}>demo</span>.
          </div>
        )}
      </form>
    </div>
  );
};

const LoginField = ({ label, children }) => (
  <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
    <span style={{ fontSize: 12, color: "var(--fg-3)", fontWeight: 500 }}>{label}</span>
    {children}
  </label>
);

const LoginInput = React.forwardRef(({ style, ...rest }, ref) => (
  <input ref={ref} style={{
    fontFamily: "inherit", fontSize: 15, padding: "11px 14px",
    border: "1px solid var(--border-default)", borderRadius: "var(--radius-md)",
    background: "var(--neutral-0)", color: "var(--fg-1)", outline: "none", width: "100%",
    transition: "border-color var(--dur-fast) var(--ease-out), box-shadow var(--dur-fast) var(--ease-out)",
    ...style,
  }} {...rest} />
));

window.Login = Login;
