import {
  type CSSProperties,
  type FormEvent,
  type InputHTMLAttributes,
  type ReactNode,
  forwardRef,
  useEffect,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/primitives";

export function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  // If already authenticated when the page mounts — redirect.
  useEffect(() => {
    if (isAuthenticated) {
      navigate("/", { replace: true });
    }
  }, [isAuthenticated, navigate]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    setLoading(true);
    try {
      await login(username.trim(), password);
      navigate("/", { replace: true });
    } catch (error) {
      if (error instanceof Error) {
        // Friendly translation for common auth failure
        if (/401|unauthor/i.test(error.message)) {
          setErr("Неверный логин или пароль.");
        } else {
          setErr(error.message);
        }
      } else {
        setErr("Ошибка входа.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "var(--bg-app)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
      }}
    >
      <form
        onSubmit={handleSubmit}
        style={{
          width: 360,
          display: "flex",
          flexDirection: "column",
          gap: 22,
        }}
      >
        {/* Wordmark */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            marginBottom: 4,
          }}
        >
          <span
            style={{
              width: 12,
              height: 12,
              background: "var(--primary-500)",
              borderRadius: 3,
            }}
          />
          <span
            style={{
              fontFamily: "var(--font-display)",
              fontSize: 22,
              fontWeight: 600,
              color: "var(--fg-1)",
              letterSpacing: "-0.015em",
            }}
          >
            Cadence
          </span>
        </div>

        {/* Heading */}
        <div style={{ marginBottom: 2 }}>
          <div
            style={{
              fontFamily: "var(--font-display)",
              fontSize: 24,
              fontWeight: 600,
              color: "var(--fg-1)",
              letterSpacing: "-0.015em",
              marginBottom: 6,
            }}
          >
            Вход в рабочее пространство
          </div>
          <div
            style={{
              fontSize: 14,
              color: "var(--fg-3)",
              lineHeight: "20px",
            }}
          >
            OKR-ассистент для командных и функциональных лидеров.
          </div>
        </div>

        <LoginField label="Логин">
          <LoginInput
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoFocus
            autoComplete="username"
            required
          />
        </LoginField>
        <LoginField label="Пароль">
          <LoginInput
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </LoginField>

        {err && (
          <div
            style={{
              fontSize: 13,
              color: "var(--status-risk-fg)",
              background: "var(--status-risk-bg)",
              padding: "8px 12px",
              borderRadius: 8,
            }}
          >
            {err}
          </div>
        )}

        <Button
          variant="primary"
          size="lg"
          type="submit"
          disabled={loading}
          style={{ justifyContent: "center" }}
        >
          {loading ? "Входим…" : "Войти"}
        </Button>

        <div
          style={{
            fontSize: 12,
            color: "var(--fg-muted)",
            lineHeight: "18px",
            marginTop: 4,
            paddingTop: 14,
            borderTop: "1px dashed var(--neutral-200)",
          }}
        >
          Тестовые аккаунты:{" "}
          <span style={{ fontFamily: "var(--font-mono)" }}>owner1</span>
          {" · "}
          <span style={{ fontFamily: "var(--font-mono)" }}>owner2</span>
          {" — пароль "}
          <span style={{ fontFamily: "var(--font-mono)" }}>okr123</span>.
          {" Админ: "}
          <span style={{ fontFamily: "var(--font-mono)" }}>admin</span> /{" "}
          <span style={{ fontFamily: "var(--font-mono)" }}>admin123</span>.
        </div>
      </form>
    </div>
  );
}

function LoginField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <span style={{ fontSize: 12, color: "var(--fg-3)", fontWeight: 500 }}>
        {label}
      </span>
      {children}
    </label>
  );
}

type LoginInputProps = InputHTMLAttributes<HTMLInputElement> & {
  style?: CSSProperties;
};

const LoginInput = forwardRef<HTMLInputElement, LoginInputProps>(
  ({ style, ...rest }, ref) => (
    <input
      ref={ref}
      style={{
        fontFamily: "inherit",
        fontSize: 15,
        padding: "11px 14px",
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
LoginInput.displayName = "LoginInput";
