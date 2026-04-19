import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { Contour, ContourSummary } from "@/types";
import { useContours } from "@/hooks/useContours";
import { LEVEL_LABEL, plural } from "@/data/dictionaries";
import { formatRelative } from "@/lib/time";
import {
  Badge,
  Button,
  Icon,
  type BadgeStatus,
} from "@/components/primitives";
import { NewContourModal } from "@/components/NewContourModal";

function mapStatusToBadge(status: ContourSummary["status"]): BadgeStatus {
  switch (status) {
    case "draft":
      return "draft";
    case "in_progress":
      return "progress";
    case "agreed":
      return "agreed";
    case "exported":
      return "exported";
  }
}

export function ContourListPage() {
  const navigate = useNavigate();
  const { contours, loading, error, refetch } = useContours();
  const [newOpen, setNewOpen] = useState<boolean>(false);

  const handleCreated = (contour: Contour): void => {
    setNewOpen(false);
    void refetch();
    navigate(`/contours/${contour.id}`);
  };

  const mostRecent = useMemo(() => {
    if (contours.length === 0) return null;
    // Pick max by updated_at (fall back to list order if all equal).
    let latest = contours[0];
    if (!latest) return null;
    for (const c of contours) {
      if (
        new Date(c.updated_at).getTime() > new Date(latest.updated_at).getTime()
      ) {
        latest = c;
      }
    }
    return latest;
  }, [contours]);

  return (
    <main
      style={{
        flex: 1,
        overflowY: "auto",
        padding: "40px 56px 72px",
      }}
    >
      <div style={{ maxWidth: 1080, margin: "0 auto" }}>
        <div style={{ marginBottom: 10 }}>
          <div
            style={{
              fontSize: 11,
              color: "var(--fg-3)",
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              fontWeight: 600,
              marginBottom: 8,
            }}
          >
            OKR-контуры · {contours.length}{" "}
            {plural(contours.length, "активный", "активных", "активных")}
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "baseline",
              gap: 16,
            }}
          >
            <h1
              style={{
                fontFamily: "var(--font-display)",
                fontSize: 28,
                fontWeight: 600,
                color: "var(--fg-1)",
                letterSpacing: "-0.015em",
                margin: 0,
              }}
            >
              Мои контуры OKR
            </h1>
            {contours.length > 0 && (
              <Button
                variant="primary"
                leftIcon="plus"
                onClick={() => setNewOpen(true)}
              >
                Новый контур
              </Button>
            )}
          </div>
          {contours.length > 0 && (
            <div
              style={{ fontSize: 14, color: "var(--fg-3)", marginTop: 6 }}
            >
              {contours.length}{" "}
              {plural(contours.length, "контур", "контура", "контуров")}
              {mostRecent && (
                <>
                  {" "}· последнее обновление —{" "}
                  {formatRelative(mostRecent.updated_at)}
                </>
              )}
            </div>
          )}
        </div>

        {error && (
          <div
            style={{
              marginTop: 24,
              background: "var(--status-risk-bg)",
              color: "var(--status-risk-fg)",
              padding: "12px 16px",
              borderRadius: "var(--radius-md)",
              fontSize: 14,
            }}
          >
            Не удалось загрузить контуры: {error.message}
          </div>
        )}

        {loading ? (
          <div
            style={{
              marginTop: 48,
              color: "var(--fg-3)",
              fontSize: 14,
              textAlign: "center",
            }}
          >
            Загрузка…
          </div>
        ) : contours.length === 0 ? (
          <EmptyState onNew={() => setNewOpen(true)} />
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
              gap: 16,
              marginTop: 32,
            }}
          >
            {contours.map((c) => (
              <ContourCard
                key={c.id}
                contour={c}
                onOpen={() => navigate(`/contours/${c.id}`)}
              />
            ))}
          </div>
        )}
      </div>

      <NewContourModal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        onCreated={handleCreated}
      />
    </main>
  );
}

interface ContourCardProps {
  contour: ContourSummary;
  onOpen: () => void;
}

function ContourCard({ contour, onOpen }: ContourCardProps) {
  return (
    <div
      onClick={onOpen}
      className="list-card"
      style={{
        background: "var(--bg-card)",
        borderRadius: "var(--radius-lg)",
        padding: "20px 22px",
        cursor: "pointer",
        display: "flex",
        flexDirection: "column",
        gap: 14,
        transition: "background var(--dur-fast) var(--ease-out)",
        minHeight: 160,
      }}
    >
      <div
        style={{
          display: "flex",
          gap: 8,
          alignItems: "center",
          flexWrap: "wrap",
        }}
      >
        <span
          style={{
            fontSize: 11,
            padding: "2px 8px",
            borderRadius: 4,
            background: "var(--neutral-100)",
            color: "var(--fg-2)",
            letterSpacing: "-0.005em",
            fontWeight: 500,
          }}
        >
          {LEVEL_LABEL[contour.level] ?? contour.level}
        </span>
        <span
          style={{
            fontSize: 12,
            color: "var(--fg-3)",
            fontFamily: "var(--font-mono)",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {contour.horizon}
        </span>
        <div style={{ flex: 1 }} />
        <Badge status={mapStatusToBadge(contour.status)} />
      </div>

      <div
        style={{
          fontSize: 17,
          fontWeight: 600,
          color: "var(--fg-1)",
          letterSpacing: "-0.005em",
          lineHeight: "24px",
          display: "-webkit-box",
          WebkitLineClamp: 2,
          WebkitBoxOrient: "vertical",
          overflow: "hidden",
        }}
      >
        {contour.title}
      </div>

      <div style={{ flex: 1 }} />

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          fontSize: 12.5,
          color: "var(--fg-3)",
          paddingTop: 10,
          borderTop: "1px solid var(--neutral-100)",
        }}
      >
        <span>
          {contour.objectives_count}{" "}
          {plural(
            contour.objectives_count,
            "цель",
            "цели",
            "целей",
          )}{" "}
          · {contour.key_results_count} KR
        </span>
        <span style={{ fontSize: 12.5, color: "var(--fg-3)" }}>
          {formatRelative(contour.updated_at)}
        </span>
      </div>
    </div>
  );
}

function EmptyState({ onNew }: { onNew: () => void }) {
  return (
    <div
      style={{
        marginTop: 64,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        textAlign: "center",
        maxWidth: 460,
        marginLeft: "auto",
        marginRight: "auto",
      }}
    >
      <div
        style={{
          width: 72,
          height: 72,
          marginBottom: 20,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "var(--primary-50)",
          borderRadius: 16,
          color: "var(--primary-700)",
        }}
      >
        <Icon name="target" size={28} />
      </div>
      <div
        style={{
          fontFamily: "var(--font-display)",
          fontSize: 22,
          fontWeight: 600,
          color: "var(--fg-1)",
          letterSpacing: "-0.01em",
          marginBottom: 8,
        }}
      >
        Здесь появятся ваши OKR-контуры
      </div>
      <div
        style={{
          fontSize: 14,
          color: "var(--fg-3)",
          lineHeight: "22px",
          marginBottom: 22,
        }}
      >
        Создайте первый контур — Cadence поможет сформулировать цели и ключевые
        результаты за одну рабочую сессию.
      </div>
      <Button variant="primary" size="lg" leftIcon="plus" onClick={onNew}>
        Создать первый контур
      </Button>
    </div>
  );
}
