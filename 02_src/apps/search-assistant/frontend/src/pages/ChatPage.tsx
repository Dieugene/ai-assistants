import { useAuth } from "@/hooks/useAuth";
import { useSessions } from "@/hooks/useSessions";
import { SessionSidebar } from "@/components/SessionSidebar";
import { ChatThread } from "@/components/ChatThread";
import { Button } from "@/components/ui/button";
import { Menu, Search, Pencil } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useState, useRef, useEffect } from "react";

function InlineEditTitle({
  value,
  onSave,
}: {
  value: string;
  onSave: (newTitle: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  function handleSave() {
    const trimmed = draft.trim();
    if (trimmed && trimmed !== value) {
      onSave(trimmed);
    } else {
      setDraft(value);
    }
    setEditing(false);
  }

  if (editing) {
    return (
      <input
        ref={inputRef}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={handleSave}
        onKeyDown={(e) => {
          if (e.key === "Enter") handleSave();
          if (e.key === "Escape") {
            setDraft(value);
            setEditing(false);
          }
        }}
        className="h-7 rounded border border-primary/30 bg-transparent px-2 text-sm font-medium text-foreground outline-none ring-ring focus:ring-1"
        style={{ minWidth: "200px" }}
      />
    );
  }

  return (
    <div
      className="group flex cursor-pointer items-center gap-1.5"
      onDoubleClick={() => setEditing(true)}
      title="Двойной клик для переименования"
    >
      <h1 className="text-sm font-medium text-muted-foreground">
        {value}
      </h1>
      <Pencil className="h-3 w-3 text-muted-foreground/0 transition-colors group-hover:text-muted-foreground/60" />
    </div>
  );
}

export function ChatPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const {
    sessions,
    activeSession,
    activeSessionId,
    loading: sessionsLoading,
    createSession,
    deleteSession,
    selectSession,
    renameSession,
  } = useSessions();

  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background">
      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed inset-y-0 left-0 z-40 w-[280px] border-r border-sidebar-border
          transition-transform duration-200 ease-in-out
          md:relative md:translate-x-0
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        <SessionSidebar
          sessions={sessions}
          activeSessionId={activeSessionId}
          loading={sessionsLoading}
          onSelect={(id) => {
            selectSession(id);
            setSidebarOpen(false);
          }}
          onCreate={createSession}
          onDelete={deleteSession}
          onRename={renameSession}
          user={user}
          onLogout={handleLogout}
        />
      </aside>

      {/* Main content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Minimal header */}
        <header className="flex h-12 shrink-0 items-center border-b bg-background/80 px-4 backdrop-blur-sm">
          <Button
            variant="ghost"
            size="icon"
            className="mr-2 md:hidden"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu className="h-5 w-5" />
          </Button>
          {activeSession ? (
            <InlineEditTitle
              value={activeSession.title}
              onSave={(title) => renameSession(activeSession.id, title)}
            />
          ) : (
            <h1 className="text-sm font-medium text-muted-foreground">
              Поисковый ассистент
            </h1>
          )}
        </header>

        {/* Chat area */}
        <main className="flex-1 overflow-hidden">
          {activeSessionId ? (
            <ChatThread sessionId={activeSessionId} />
          ) : (
            <div className="flex h-full items-center justify-center">
              <div className="text-center">
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/5">
                  <Search className="h-8 w-8 text-primary/40" />
                </div>
                <p className="text-lg font-semibold text-foreground/70">
                  Выберите сессию или создайте новую
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Используйте боковую панель для навигации
                </p>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
