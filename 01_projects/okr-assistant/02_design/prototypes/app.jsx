/* global React, ReactDOM, Icon, Avatar, Button,
   Login, ContourList, Workspace, NewContourModal, ExportModal, TweaksPanel, TWEAK_DEFAULTS,
   USERS, PHASES, seedGrowthContour, seedList */

const STORAGE_KEY = "cadence.state.v1";

const App = () => {
  // ---------- Persisted state ----------
  const initial = (() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return null;
  })();

  const [userId, setUserId]   = React.useState(initial?.userId || null);
  const [route, setRoute]     = React.useState(initial?.route || "list"); // "list" | "workspace"
  const [list, setList]       = React.useState(initial?.list || seedList());
  const [contour, setContour] = React.useState(initial?.contour || seedGrowthContour());
  const [activeTab, setActiveTab] = React.useState(initial?.activeTab || "tree");
  const [tweaksOpen, setTweaksOpen] = React.useState(false);
  const [tweaks, setTweaks] = React.useState(initial?.tweaks || TWEAK_DEFAULTS);

  const [newOpen, setNewOpen] = React.useState(false);
  const [exportOpen, setExportOpen] = React.useState(false);
  const [exporting, setExporting] = React.useState(false);

  const [messages, setMessages] = React.useState(contour.messages || []);
  const [typing, setTyping]     = React.useState(null);
  const [retryError, setRetryError] = React.useState(null);
  const [lastUserMsg, setLastUserMsg] = React.useState(null);

  const [updatedTabs, setUpdatedTabs] = React.useState(new Set());
  const [highlightId, setHighlightId] = React.useState(null);
  const [highlightKey, setHighlightKey] = React.useState(null);

  const [toast, setToast] = React.useState(null);

  // Persist
  React.useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        userId, route, list, contour: { ...contour, messages }, activeTab, tweaks,
      }));
    } catch (e) {}
  }, [userId, route, list, contour, messages, activeTab, tweaks]);

  // Tweaks host handshake
  React.useEffect(() => {
    const onMsg = (e) => {
      if (e.data?.type === "__activate_edit_mode") setTweaksOpen(true);
      if (e.data?.type === "__deactivate_edit_mode") setTweaksOpen(false);
    };
    window.addEventListener("message", onMsg);
    window.parent.postMessage({ type: "__edit_mode_available" }, "*");
    return () => window.removeEventListener("message", onMsg);
  }, []);
  const setTweak = (patch) => {
    setTweaks(t => {
      const next = { ...t, ...patch };
      window.parent.postMessage({ type: "__edit_mode_set_keys", edits: patch }, "*");
      return next;
    });
  };

  // Auto-dismiss toast
  React.useEffect(() => {
    if (toast) { const t = setTimeout(() => setToast(null), 4000); return () => clearTimeout(t); }
  }, [toast]);

  // Clear tab update indicator when user opens a tab
  const handleTabChange = (t) => {
    setActiveTab(t);
    setUpdatedTabs(s => { const n = new Set(s); n.delete(t); return n; });
  };

  const flashHighlight = (id, tabKey) => {
    setHighlightId(id);
    if (tabKey && tabKey !== activeTab) {
      setUpdatedTabs(s => new Set([...s, tabKey]));
    }
    setTimeout(() => setHighlightId(null), 1800);
  };
  const flashKey = (key) => {
    setHighlightKey(key);
    setTimeout(() => setHighlightKey(null), 1800);
  };

  // ---------- Contour mutations ----------
  const mutate = (fn) => setContour(c => fn(c));

  const onEditKR = (objId, krId, patch) => mutate(c => ({
    ...c, objectives: c.objectives.map(o => o.id === objId ? {
      ...o, krs: o.krs.map(k => k.id === krId ? { ...k, ...patch } : k)
    } : o)
  }));
  const onEditObj = (objId, patch) => mutate(c => ({
    ...c, objectives: c.objectives.map(o => o.id === objId ? { ...o, ...patch } : o)
  }));
  const onEditContext = (ctx) => mutate(c => ({ ...c, context: ctx }));
  const onEditCadence = (rules) => mutate(c => ({ ...c, cadenceRules: rules }));
  const onAddCheckpoint = () => mutate(c => ({
    ...c, checkpoints: [...c.checkpoints, { id: `cp-${Date.now()}`, when: "—", what: "Новая контрольная точка", who: "—", format: "—" }]
  }));
  const onEditCheckpoint = (id, patch) => mutate(c => ({
    ...c, checkpoints: c.checkpoints.map(cp => cp.id === id ? { ...cp, ...patch } : cp)
  }));
  const onAddInitiative = (krId) => mutate(c => ({
    ...c, initiatives: [...(c.initiatives || []), { id: `i-${Date.now()}`, krId, title: "Новая инициатива", owner: "—", due: "—" }]
  }));
  const onEditInitiative = (id, patch) => mutate(c => ({
    ...c, initiatives: (c.initiatives || []).map(i => i.id === id ? { ...i, ...patch } : i)
  }));
  const onRemoveInitiative = (id) => mutate(c => ({
    ...c, initiatives: (c.initiatives || []).filter(i => i.id !== id)
  }));
  const onChangeName  = (v) => mutate(c => ({ ...c, name: v }));
  const onChangeStage = (stage) => mutate(c => ({ ...c, stage }));

  // ---------- Phase click ----------
  const completedPhases = PHASES.slice(0, PHASES.findIndex(p => p.id === contour.phase)).map(p => p.id);
  const onClickPhase = (phaseId) => {
    const phaseLabel = PHASES.find(p => p.id === phaseId).label;
    setMessages(m => [...m, {
      role: "user", phase: contour.phase,
      text: `Давайте вернёмся к фазе «${phaseLabel}».`,
    }]);
    simulateReply(`Хорошо, пересобираем фазу «${phaseLabel}». Где именно вы хотите пройтись ещё раз — по формулировкам или по критериям?`, { phase: phaseId });
  };

  // ---------- Chat send ----------
  const simulateReply = (text, opts = {}) => {
    setTyping("формулирует ответ…");
    setRetryError(null);
    setTimeout(() => {
      setTyping(null);
      setMessages(m => [...m, { role: "assistant", phase: opts.phase || contour.phase, text }]);
      if (opts.phase) mutate(c => ({ ...c, phase: opts.phase }));
      if (opts.mutate) opts.mutate();
    }, 1100);
  };

  const handleSend = (text) => {
    const t = text.trim(); if (!t) return;
    setLastUserMsg(t);
    setMessages(m => [...m, { role: "user", phase: contour.phase, text: t }]);

    // Smart demo reactions
    const lower = t.toLowerCase();
    if (lower.includes("ошибк") || lower.includes("fail")) {
      setTyping("формулирует ответ…");
      setTimeout(() => { setTyping(null); setRetryError("сервер модели ответил 503"); }, 900);
      return;
    }
    if (lower.includes("retention") || lower.includes("удержан") || lower.includes("новый kr")) {
      simulateReply("Добавил KR-2.4 про retention на 3-м месяце. Baseline взял 54% — из последней когорты. Target подтвердите, если не подходит.", {
        mutate: () => {
          const newKR = {
            id: `kr-2-4-${Date.now()}`, code: "KR-2.4", title: "Retention cohort M3",
            baseline: 54, target: 68, current: 54, unit: "%",
            metricType: "growth", owner: "Анна К.", source: "Когортная аналитика",
            progress: 0, status: "draft",
          };
          mutate(c => ({ ...c, objectives: c.objectives.map((o, i) => i === 1 ? { ...o, krs: [...o.krs, newKR], krCount: o.krCount + 1 } : o) }));
          setTimeout(() => flashHighlight(newKR.id, "tree"), 10);
        }
      });
      return;
    }
    if (lower.includes("контекст") || lower.includes("миссия")) {
      simulateReply("Уточнил миссию в карточке «Контекст» — добавил акцент на unit-экономику. Посмотрите.", {
        phase: "context",
        mutate: () => {
          mutate(c => ({ ...c, context: { ...c.context, mission: "Увеличить долю активных клиентов и стабилизировать unit-экономику основного продукта к концу Q1. Ключевой рычаг — сочетание роста MRR и снижения churn." } }));
          setTimeout(() => { flashKey("mission"); if (activeTab !== "context") setUpdatedTabs(s => new Set([...s, "context"])); }, 10);
        }
      });
      return;
    }
    simulateReply("Хорошо, понял. Давайте зафиксируем это и двинемся дальше.");
  };

  const handleRetry = () => {
    setRetryError(null);
    if (lastUserMsg) handleSend(lastUserMsg);
  };

  // ---------- Auth ----------
  if (!userId) return <Login onLogin={(id) => { setUserId(id); setRoute("list"); }} showDemoHint={tweaks.showDemoHint} />;
  const currentUser = USERS[userId];

  // ---------- List screen ----------
  const visibleList = tweaks.emptyListOnStart && list.length === seedList().length ? [] : list;

  const openContour = (id) => {
    // In this POC any card opens the Growth contour (it's the only fully modelled one)
    const base = seedGrowthContour();
    const meta = list.find(c => c.id === id) || {};
    const resolved = { ...base, id: meta.id || base.id, name: meta.name || base.name, level: meta.level || base.level, horizon: meta.horizon || base.horizon, stage: meta.stage || base.stage };
    setContour(resolved);
    setMessages(resolved.messages || []);
    setActiveTab("tree");
    setRoute("workspace");
  };

  const createContour = ({ level, horizon, name, ownerId }) => {
    const id = `c-${Date.now()}`;
    const item = { id, name, level, horizon, stage: "draft", ownerId, objectives: 0, krs: 0, updatedAt: "только что" };
    setList(l => [item, ...l]);
    // Build a fresh contour
    const fresh = {
      ...seedGrowthContour(), id, name, level, horizon, stage: "draft", ownerId,
      objectives: [], messages: [
        { role: "assistant", phase: "context",
          text: `Доброе утро. Мы создали контур «${name}» на уровне «${window.LEVEL_LABEL[level]}», горизонт ${horizon}. Расскажите в двух-трёх предложениях — какая ключевая задача стоит перед вашей командой на этот период?` },
      ],
      context: { mission: "", priorities: [], constraints: [], stakeholders: [] },
      phase: "context",
    };
    setContour(fresh);
    setMessages(fresh.messages);
    setActiveTab("context");
    setNewOpen(false);
    setRoute("workspace");
  };

  const onExport = (target, scope) => {
    setExporting(true);
    setTimeout(() => {
      setExporting(false);
      setExportOpen(false);
      onChangeStage("exported");
      // Update list entry too
      setList(l => l.map(c => c.id === contour.id ? { ...c, stage: "exported", updatedAt: "только что" } : c));
      const targetLabel = target === "gsheets" ? "Google Sheets" : "Notion";
      const url = target === "gsheets"
        ? "https://docs.google.com/spreadsheets/d/cadence-q1-growth"
        : "https://notion.so/cadence-q1-growth";
      setToast({ kind: "ok", text: `Экспорт в ${targetLabel} завершён.`, link: url });
    }, 900);
  };

  // Build chat width from tweak
  const leftPct = tweaks.chatWidth;
  const rightPct = 100 - tweaks.chatWidth;

  return (
    <div data-screen-label={route === "list" ? "01 Список контуров" : "02 Рабочее пространство"}
      style={{ height: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-app)" }}>
      {/* Top bar */}
      <header style={{
        height: 56, flexShrink: 0, background: "var(--bg-surface)",
        borderBottom: "1px solid var(--border-default)",
        padding: "0 20px", display: "flex", alignItems: "center", gap: 16,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 9, cursor: "pointer" }} onClick={() => setRoute("list")}>
          <span style={{ width: 10, height: 10, background: "var(--primary-500)", borderRadius: 2 }} />
          <span style={{
            fontFamily: "var(--font-display)", fontSize: 17, fontWeight: 600,
            color: "var(--fg-1)", letterSpacing: "-0.015em",
          }}>Cadence</span>
        </div>
        <div style={{ flex: 1 }} />
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Avatar glyph={currentUser.glyph} size={28} tone="neutral" />
          <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.2 }}>
            <span style={{ fontSize: 13, fontWeight: 500, color: "var(--fg-1)" }}>{currentUser.short}</span>
          </div>
          <button onClick={() => { setUserId(null); setRoute("list"); }} title="Выход" className="ghost-btn" style={{
            marginLeft: 6, padding: "6px", border: "none", borderRadius: 6, background: "transparent",
            color: "var(--fg-3)", cursor: "pointer",
          }}>
            <Icon name="log-out" size={16} />
          </button>
        </div>
      </header>

      {/* Body */}
      {route === "list" ? (
        <ContourList
          contours={visibleList}
          currentUser={currentUser}
          onOpen={openContour}
          onNew={() => setNewOpen(true)}
        />
      ) : (
        <Workspace
          contour={contour} messages={messages} typing={typing}
          retryError={retryError} onRetry={handleRetry}
          activeTab={activeTab} onTabChange={handleTabChange} updatedTabs={updatedTabs}
          highlightId={highlightId} highlightKey={highlightKey}
          onBack={() => setRoute("list")}
          onOpenExport={() => setExportOpen(true)}
          onChangeName={onChangeName} onChangeStage={onChangeStage}
          onSend={handleSend}
          onEditKR={onEditKR}
          onEditObj={onEditObj}
          onEditContext={onEditContext}
          onEditCadence={onEditCadence}
          onAddCheckpoint={onAddCheckpoint}
          onEditCheckpoint={onEditCheckpoint}
          onAddInitiative={onAddInitiative}
          onEditInitiative={onEditInitiative}
          onRemoveInitiative={onRemoveInitiative}
          onClickPhase={onClickPhase}
          completedPhases={completedPhases}
          leftPct={leftPct}
          rightPct={rightPct}
        />
      )}

      <NewContourModal
        open={newOpen}
        currentUserId={userId}
        onClose={() => setNewOpen(false)}
        onCreate={createContour}
      />

      <ExportModal
        open={exportOpen}
        contour={contour}
        onClose={() => !exporting && setExportOpen(false)}
        onExport={onExport}
      />

      {toast && <Toast toast={toast} onClose={() => setToast(null)} />}

      <TweaksPanel open={tweaksOpen} tweaks={tweaks} onChange={setTweak} onClose={() => setTweaksOpen(false)} />
    </div>
  );
};

// Workspace wrapper removed — Workspace handles split widths directly

const Toast = ({ toast, onClose }) => (
  <div style={{
    position: "fixed", bottom: 24, right: 24, zIndex: 2000,
    background: "var(--neutral-0)", borderRadius: 10, padding: "12px 16px",
    boxShadow: "var(--shadow-md)", display: "flex", gap: 12, alignItems: "flex-start",
    maxWidth: 420, animation: "slideUp var(--dur-med) var(--ease-out)",
    border: "1px solid var(--neutral-100)",
  }}>
    <span style={{ width: 10, height: 10, borderRadius: 999, background: "var(--primary-500)", flexShrink: 0, marginTop: 7 }} />
    <div style={{ fontSize: 13.5, color: "var(--fg-1)", lineHeight: "20px", flex: 1 }}>
      {toast.text}
      {toast.link && (
        <div style={{ marginTop: 4 }}>
          <a href={toast.link} target="_blank" rel="noopener" style={{
            color: "var(--primary-700)", fontSize: 13, textDecoration: "none", fontWeight: 500,
          }}>Открыть документ →</a>
        </div>
      )}
    </div>
    <button onClick={onClose} style={{ background: "transparent", border: "none", color: "var(--fg-muted)", cursor: "pointer" }}>
      <Icon name="x" size={14} />
    </button>
  </div>
);

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(<App />);
