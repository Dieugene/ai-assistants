import { useEffect, useState } from "react";
import type { Contour } from "@/types";
import { api } from "@/lib/api";
import { Button, Icon } from "./primitives";

export interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  contour: Contour;
}

type Phase = "idle" | "requesting" | "ready" | "downloading" | "done" | "error";

interface ExportResult {
  file_id: string;
  filename: string;
}

export function ExportModal({ open, onClose, contour }: ExportModalProps) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [result, setResult] = useState<ExportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setPhase("idle");
      setResult(null);
      setError(null);
    }
  }, [open]);

  if (!open) return null;

  const busy = phase === "requesting" || phase === "downloading";

  const startExport = async (): Promise<void> => {
    setPhase("requesting");
    setError(null);
    try {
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
      // Use fetch+blob so we can pass the auth header, then trigger a save
      // via a temporary anchor.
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
      // revoke on next tick to let the browser pick it up
      setTimeout(() => URL.revokeObjectURL(url), 0);
      setPhase("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setPhase("error");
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
          width: 520,
          maxWidth: "calc(100vw - 48px)",
          position: "relative",
          display: "flex",
          flexDirection: "column",
          gap: 16,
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
          Ассистент подготовит XLSX-файл с тремя листами: дерево OKR,
          плоская таблица KR и план каденции.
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
            }}
          >
            {error}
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
          {phase === "idle" || phase === "error" ? (
            <Button
              variant="primary"
              leftIcon="download"
              onClick={() => void startExport()}
              disabled={busy}
            >
              Сформировать файл
            </Button>
          ) : phase === "ready" ? (
            <Button
              variant="primary"
              leftIcon="download"
              onClick={() => void download()}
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
