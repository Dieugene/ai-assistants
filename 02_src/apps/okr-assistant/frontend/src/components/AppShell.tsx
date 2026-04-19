import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Avatar, Icon, initialsOf } from "./primitives";

/**
 * Shorten a display name for the top bar.
 *   "Елена Иванова"        → "Елена И."
 *   "Admin"                → "Admin"
 *   "Алексей Петров Котов" → "Алексей К."
 * If the resulting short form is longer than 20 chars, we return it as-is
 * anyway — callers typically get short names from the backend.
 */
function shortName(displayName: string): string {
  const trimmed = (displayName ?? "").trim();
  if (trimmed.length <= 20) return trimmed;
  const parts = trimmed.split(/\s+/);
  if (parts.length < 2) return trimmed;
  const first = parts[0] ?? "";
  const last = parts[parts.length - 1] ?? "";
  const lastInitial = last.charAt(0);
  return lastInitial ? `${first} ${lastInitial}.` : first;
}

export interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = (): void => {
    logout();
    navigate("/login", { replace: true });
  };

  const display = user?.display_name ?? "";

  return (
    <div
      style={{
        minHeight: "100vh",
        height: "100vh",
        display: "flex",
        flexDirection: "column",
        background: "var(--bg-app)",
      }}
    >
      <header
        style={{
          height: 56,
          flexShrink: 0,
          background: "var(--bg-surface)",
          borderBottom: "1px solid var(--border-default)",
          padding: "0 20px",
          display: "flex",
          alignItems: "center",
          gap: 16,
        }}
      >
        <div
          role="button"
          tabIndex={0}
          onClick={() => navigate("/")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              navigate("/");
            }
          }}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 9,
            cursor: "pointer",
            userSelect: "none",
          }}
        >
          <span
            style={{
              width: 12,
              height: 12,
              background: "var(--primary-500)",
              borderRadius: 2,
            }}
          />
          <span
            style={{
              fontFamily: "var(--font-display)",
              fontSize: 17,
              fontWeight: 600,
              color: "var(--fg-1)",
              letterSpacing: "-0.015em",
            }}
          >
            Cadence
          </span>
        </div>
        <div style={{ flex: 1 }} />
        {user && (
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Avatar glyph={initialsOf(display)} size={28} tone="neutral" />
            <span
              style={{
                fontSize: 13,
                fontWeight: 500,
                color: "var(--fg-1)",
                lineHeight: 1.2,
              }}
            >
              {shortName(display)}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              title="Выход"
              aria-label="Выход"
              className="ghost-btn"
              style={{
                marginLeft: 6,
                padding: "6px",
                border: "none",
                borderRadius: 6,
                background: "transparent",
                color: "var(--fg-3)",
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name="log-out" size={16} />
            </button>
          </div>
        )}
      </header>

      <main
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          minHeight: 0,
        }}
      >
        {children}
      </main>
    </div>
  );
}
