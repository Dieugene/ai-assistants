import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useContour } from "@/hooks/useContour";
import { LEVEL_LABEL, PHASES } from "@/data/dictionaries";
import { api } from "@/lib/api";
import {
  Badge,
  Button,
  EditableText,
  Icon,
  type BadgeStatus,
} from "@/components/primitives";
import { ChatPane } from "@/components/ChatPane";
import { PhaseStepper } from "@/components/PhaseStepper";
import {
  ArtifactPanel,
  type ArtifactTab,
} from "@/components/ArtifactPanel";
import { ExportModal } from "@/components/ExportModal";
import type { ContourStatus, Phase } from "@/types";

function mapStatus(status: ContourStatus): BadgeStatus {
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

/**
 * Fallback for `phases_visited`: treat all phases strictly before the current
 * one as completed. Safe because PHASES is a linear workflow.
 */
function computeCompleted(currentPhase: Phase | null): Phase[] {
  if (!currentPhase) return [];
  const idx = PHASES.findIndex((p) => p.value === currentPhase);
  if (idx <= 0) return [];
  return PHASES.slice(0, idx).map((p) => p.value);
}

export function WorkspacePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    contour,
    artifacts,
    messages,
    phase,
    loading,
    error,
    sendMessage,
    sendPhaseMessage,
    editField,
    retry,
    streaming,
    streamingText,
    toolCalls,
    highlightedArtifactId,
    updatedTabs,
    markTabSeen,
  } = useContour(id);

  const [activeTab, setActiveTab] = useState<ArtifactTab>("context");
  const [exportOpen, setExportOpen] = useState<boolean>(false);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [localTitle, setLocalTitle] = useState<string | null>(null);

  const handleTabChange = (tab: ArtifactTab): void => {
    setActiveTab(tab);
    markTabSeen(tab);
  };

  const handleTitleChange = async (next: string): Promise<void> => {
    if (!id) return;
    const trimmed = next.trim();
    if (!trimmed) return;
    if (contour && trimmed === contour.title) return;
    // Optimistic: reflect immediately.
    setLocalTitle(trimmed);
    setTitleError(null);
    try {
      await api.patchContour(id, { title: trimmed });
      // Keep localTitle in sync with server until a fresh contour re-render clears it.
    } catch (e) {
      setTitleError(e instanceof Error ? e.message : String(e));
      setLocalTitle(null);
    }
  };

  if (loading) {
    return (
      <div
        style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "var(--fg-3)",
        }}
      >
        Загрузка контура…
      </div>
    );
  }

  if (!contour) {
    return (
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 14,
          padding: 24,
        }}
      >
        <div
          style={{
            background: "var(--status-risk-bg)",
            color: "var(--status-risk-fg)",
            padding: "12px 16px",
            borderRadius: "var(--radius-md)",
            maxWidth: 520,
            textAlign: "center",
          }}
        >
          {error?.message ?? "Контур не найден"}
        </div>
        <Button variant="ghost" onClick={() => navigate("/")}>
          К списку контуров
        </Button>
      </div>
    );
  }

  const displayedTitle = localTitle ?? contour.title;
  const retryErrorText =
    !streaming && error ? error.message : null;

  return (
    <main
      style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        minHeight: 0,
        background: "var(--bg-app)",
        position: "relative",
      }}
    >
      {/* Contour header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 14,
          padding: "12px 20px",
          background: "var(--bg-surface)",
          borderBottom: "1px solid var(--border-default)",
          flexShrink: 0,
        }}
      >
        <button
          type="button"
          onClick={() => navigate("/")}
          className="ghost-btn"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            padding: "5px 10px",
            borderRadius: 6,
            border: "none",
            background: "transparent",
            color: "var(--fg-2)",
            fontSize: 13,
            fontFamily: "inherit",
            cursor: "pointer",
            fontWeight: 500,
            transition: "background var(--dur-fast) var(--ease-out)",
          }}
        >
          <Icon name="arrow-left" size={14} />
          Мои контуры
        </button>
        <div
          style={{
            width: 1,
            height: 20,
            background: "var(--border-default)",
          }}
        />
        <div
          style={{
            flex: 1,
            display: "flex",
            alignItems: "baseline",
            gap: 10,
            minWidth: 0,
          }}
        >
          <EditableText
            value={displayedTitle}
            onChange={(next) => {
              void handleTitleChange(next);
            }}
            placeholder="Название контура"
            ariaLabel="Название контура"
            style={{
              fontSize: 17,
              fontWeight: 600,
              color: "var(--fg-1)",
              letterSpacing: "-0.005em",
              maxWidth: "100%",
            }}
          />
          <span
            style={{
              fontSize: 11,
              padding: "2px 8px",
              borderRadius: 4,
              background: "var(--neutral-100)",
              color: "var(--fg-2)",
              fontWeight: 500,
              flexShrink: 0,
            }}
          >
            {LEVEL_LABEL[contour.level] ?? contour.level}
          </span>
          <span
            style={{
              fontSize: 12.5,
              color: "var(--fg-3)",
              fontFamily: "var(--font-mono)",
              fontVariantNumeric: "tabular-nums",
              flexShrink: 0,
            }}
          >
            {contour.horizon}
          </span>
          <Badge status={mapStatus(contour.status)} />
          {titleError && (
            <span
              style={{
                fontSize: 12,
                color: "var(--status-risk-fg)",
                marginLeft: 8,
              }}
              title={titleError}
            >
              Не удалось сохранить название
            </span>
          )}
        </div>
        <Button
          variant="secondary"
          size="sm"
          leftIcon="download"
          onClick={() => setExportOpen(true)}
        >
          Экспорт
        </Button>
      </div>

      {/* Body: two columns */}
      <div
        style={{
          flex: 1,
          display: "grid",
          gridTemplateColumns: "minmax(0, 2fr) minmax(0, 3fr)",
          minHeight: 0,
        }}
      >
        <section
          style={{
            borderRight: "1px solid var(--border-default)",
            display: "flex",
            flexDirection: "column",
            minHeight: 0,
            minWidth: 0,
          }}
        >
          <PhaseStepper
            currentPhase={phase}
            completed={computeCompleted(phase)}
            onPhaseClick={(p) => {
              void sendPhaseMessage(p);
            }}
          />
          <div style={{ flex: 1, minHeight: 0 }}>
            <ChatPane
              messages={messages}
              streamingText={streamingText}
              toolCalls={toolCalls}
              streaming={streaming}
              onSend={(t) => void sendMessage(t)}
              disabled={streaming}
              typingHint="формулирует ответ…"
              retryError={retryErrorText}
              onRetry={() => void retry()}
            />
          </div>
        </section>

        <section style={{ minHeight: 0, minWidth: 0 }}>
          <ArtifactPanel
            artifacts={artifacts}
            contour={contour}
            activeTab={activeTab}
            onTabChange={handleTabChange}
            updatedTabs={updatedTabs}
            highlightArtifactId={highlightedArtifactId}
            editField={editField}
            sendMessage={sendMessage}
          />
        </section>
      </div>

      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        contour={contour}
      />
    </main>
  );
}
