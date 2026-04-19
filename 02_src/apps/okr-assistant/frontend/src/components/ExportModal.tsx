import { useEffect, useState } from "react";
import type { Contour, ContourSummary } from "@/types";
import { api } from "@/lib/api";
import { Button, Icon } from "./primitives";

export interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  /**
   * The contour to export. When a `ContourSummary` is supplied we also
   * render Objectives/Key Results counts under the title; for a bare
   * `Contour` (e.g. from WorkspacePage) the counts are omitted.
   */
  contour: Contour | ContourSummary;
}

type Phase = "idle" | "requesting" | "ready" | "downloading" | "done" | "error";

interface ExportResult {
  file_id: string;
  filename: string;
}

interface Scope {
  tree: boolean;
  table: boolean;
  cadence: boolean;
}

export function ExportModal({ open, onClose, contour }: ExportModalProps) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [result, setResult] = useState<ExportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scope, setScope] = useState<Scope>({
    tree: true,
    table: true,
    cadence: true,
  });

  useEffect(() => {
    if (open) {
      setPhase("idle");
      setResult(null);
      setError(null);
      setScope({ tree: true, table: true, cadence: true });
    }
  }, [open]);

  if (!open) return null;

  const busy = phase === "requesting" || phase === "downloading";
  const summary = contour as Partial<ContourSummary>;
  const objectivesCount = summary.objectives_count;
  const keyResultsCount = summary.key_results_count;
  const hasCounts =
    typeof objectivesCount === "number" && typeof keyResultsCount === "number";

  const startExport = async (): Promise<void> => {
    setPhase("requesting");
    setError(null);
    try {
      // NOTE: `scope` is local-only for now — the backend exports the full
      // contour. Scope filtering is on the roadmap; until then the flags
      // are a UX affordance that matches the prototype.
      const res = await api.exportContour(contour.id);
      setResult(res);
      setPhase("ready");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setPhase("error");
    }
  };

  const download = async (): Promise<void> => {
    if (!result) return;
    setPhase("downloading");
    setError(null);
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(api.fileUrl(result.file_id), {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = result.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 0);
      setPhase("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setPhase("error");
    }
  };

  const retry = () => {
    if (result) {
      void download();
    } else {
      void startExport();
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
          maxHeight: "calc(100vh - 48px)",
          position: "relative",
          display: "flex",
          flexDirection: "column",
          gap: 16,
          overflowY: "auto",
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
            Экспорт OKR-контура
          </div>
          <div style={{ fontSize: 13, color: "var(--fg-3)", marginTop: 4 }}>
            {contour.title}
            {hasCounts && (
              <>
                {" — "}
                {objectivesCount} Objectives, {keyResultsCount} Key Results
              </>
            )}
          </div>
        </div>

        <div
          style={{
            background: "var(--neutral-50)",
            borderRadius: "var(--radius-md)",
            padding: "14px 16px",
            fontSize: 13.5,
            color: "var(--fg-2)",
            lineHeight: "20px",
          }}
        >
          Ассистент подготовит XLSX-файл с тремя листами: дерево OKR, плоская
          таблица KR и план каденции.
        </div>

        <div>
          <div
            style={{
              fontSize: 12,
              color: "var(--fg-3)",
              fontWeight: 500,
              marginBottom: 8,
            }}
          >
            Содержимое
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {(
              [
                { k: "tree", lbl: "Дерево OKR" },
                { k: "table", lbl: "Таблица" },
                { k: "cadence", lbl: "Каденция" },
              ] as const
            ).map((r) => (
              <label
                key={r.k}
                style={{
                  display: "flex",
                  gap: 10,
                  alignItems: "center",
                  padding: "6px 2px",
                  fontSize: 14,
                  color: "var(--fg-1)",
                  cursor: busy ? "not-allowed" : "pointer",
                }}
              >
                <input
                  type="checkbox"
                  disabled={busy}
                  checked={scope[r.k]}
                  onChange={(e) =>
                    setScope((prev) => ({ ...prev, [r.k]: e.target.checked }))
                  }
                  style={{
                    accentColor: "var(--primary-500)",
                    width: 15,
                    height: 15,
                  }}
                />
                {r.lbl}
              </label>
            ))}
          </div>
        </div>

        {phase === "requesting" && <Status text="формируем файл…" />}
        {phase === "downloading" && <Status text="скачиваем…" />}
        {phase === "ready" && result && (
          <div
            style={{
              background: "var(--primary-50)",
              borderRadius: "var(--radius-md)",
              padding: "12px 14px",
              fontSize: 13.5,
              color: "var(--primary-700)",
            }}
          >
            Файл готов: <b>{result.filename}</b>
          </div>
        )}
        {phase === "done" && (
          <div
            style={{
              background: "var(--status-done-bg)",
              borderRadius: "var(--radius-md)",
              padding: "12px 14px",
              fontSize: 13.5,
              color: "var(--status-done-fg)",
            }}
          >
            Файл скачан. Можно закрыть окно.
          </div>
        )}
        {error && (
          <div
            style={{
              background: "var(--status-risk-bg)",
              color: "var(--status-risk-fg)",
              padding: "10px 14px",
              borderRadius: "var(--radius-md)",
              fontSize: 13.5,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 10,
            }}
          >
            <span>Не удалось выгрузить — {error}</span>
            <button
              type="button"
              onClick={retry}
              disabled={busy}
              style={{
                background: "transparent",
                border: "1px solid var(--status-risk-fg)",
                padding: "4px 10px",
                borderRadius: 6,
                color: "var(--status-risk-fg)",
                fontSize: 13,
                fontFamily: "inherit",
                cursor: busy ? "not-allowed" : "pointer",
                fontWeight: 500,
              }}
            >
              Повторить
            </button>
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
            {phase === "done" ? "Закрыть" : "Отмена"}
          </Button>
          {(phase === "idle" || phase === "error") && !result ? (
            <Button
              variant="primary"
              leftIcon="download"
              onClick={() => void startExport()}
              disabled={busy}
            >
              Сформировать файл
            </Button>
          ) : phase === "ready" || (phase === "error" && result) ? (
            <Button
              variant="primary"
              leftIcon="download"
              onClick={() => void download()}
              disabled={busy}
            >
              Скачать
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function Status({ text }: { text: string }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "4px 2px",
        color: "var(--fg-3)",
        fontSize: 13,
      }}
    >
      <span
        style={{
          width: 32,
          height: 2,
          background: "var(--primary-500)",
          borderRadius: 2,
          display: "inline-block",
          animation: "pulse 1.4s var(--ease-in-out) infinite",
        }}
      />
      <span>{text}</span>
    </div>
  );
}
