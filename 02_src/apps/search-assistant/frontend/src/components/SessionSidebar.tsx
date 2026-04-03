import type { Session } from "@/types";
import type { User } from "@/types";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { Plus, Trash2, MessageSquare, Search, LogOut, Database } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface SessionSidebarProps {
  sessions: Session[];
  activeSessionId: string | null;
  loading: boolean;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onDelete: (id: string) => void;
  onRename: (id: string, title: string) => void;
  user: User | null;
  onLogout: () => void;
}

function getSessionDateGroup(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  const sessionDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());

  if (sessionDay.getTime() === today.getTime()) return "Сегодня";
  if (sessionDay.getTime() === yesterday.getTime()) return "Вчера";
  return "Ранее";
}

function groupSessionsByDate(sessions: Session[]): Map<string, Session[]> {
  const groups = new Map<string, Session[]>();
  const order = ["Сегодня", "Вчера", "Ранее"];

  for (const session of sessions) {
    const group = getSessionDateGroup(session.updated_at);
    if (!groups.has(group)) {
      groups.set(group, []);
    }
    groups.get(group)!.push(session);
  }

  // Return in correct order
  const ordered = new Map<string, Session[]>();
  for (const key of order) {
    if (groups.has(key)) {
      ordered.set(key, groups.get(key)!);
    }
  }
  return ordered;
}

function formatTime(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function SourceListsLink() {
  const navigate = useNavigate();
  return (
    <div className="border-t border-sidebar-border px-3 py-2">
      <button
        type="button"
        onClick={() => navigate("/sources")}
        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
      >
        <Database className="h-4 w-4" />
        <span>Наборы источников</span>
      </button>
    </div>
  );
}

export function SessionSidebar({
  sessions,
  activeSessionId,
  loading,
  onSelect,
  onCreate,
  onDelete,
  onRename: _onRename,
  user,
  onLogout,
}: SessionSidebarProps) {
  void _onRename; // used by parent (ChatPage) for inline title editing
  const grouped = groupSessionsByDate(sessions);

  return (
    <div className="flex h-full min-w-0 flex-col overflow-hidden bg-sidebar">
      {/* Brand header */}
      <div className="flex h-14 items-center gap-2.5 px-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
          <Search className="h-4 w-4 text-primary-foreground" />
        </div>
        <span className="text-sm font-bold tracking-tight text-sidebar-foreground">
          Поисковый ассистент
        </span>
      </div>

      {/* New session button */}
      <div className="px-3 pb-3 pt-1">
        <Button
          className="w-full justify-start gap-2 rounded-lg bg-primary font-semibold text-primary-foreground shadow-sm hover:bg-primary/90"
          onClick={onCreate}
        >
          <Plus className="h-4 w-4" />
          Новый поиск
        </Button>
      </div>

      {/* Session list */}
      <ScrollArea className="flex-1 min-w-0">
        <div className="flex w-full max-w-full flex-col gap-0.5 overflow-hidden px-2 pb-2" style={{ maxWidth: "100%" }}>
          {loading && sessions.length === 0 && (
            <div className="px-3 py-8 text-center text-sm text-muted-foreground">
              Загрузка...
            </div>
          )}
          {!loading && sessions.length === 0 && (
            <div className="px-3 py-8 text-center text-sm text-muted-foreground">
              Нет сессий
            </div>
          )}
          {Array.from(grouped.entries()).map(([groupName, groupSessions]) => (
            <div key={groupName} className="mt-3 first:mt-1">
              <div className="mb-1 px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground/70">
                {groupName}
              </div>
              {groupSessions.map((session) => {
                const isActive = activeSessionId === session.id;
                return (
                  <div
                    key={session.id}
                    className={cn(
                      "group flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2.5 text-sm transition-all",
                      isActive
                        ? "border-l-2 border-l-primary bg-sidebar-accent text-sidebar-accent-foreground"
                        : "border-l-2 border-l-transparent hover:bg-sidebar-accent/50",
                    )}
                    onClick={() => onSelect(session.id)}
                  >
                    <MessageSquare className={cn(
                      "h-4 w-4 shrink-0",
                      isActive ? "text-primary" : "text-muted-foreground",
                    )} />
                    <div className="flex-1 overflow-hidden">
                      <div className="truncate font-medium">{session.title}</div>
                      <div className="text-xs text-muted-foreground">
                        {formatTime(session.updated_at)}
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(session.id);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                    </Button>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </ScrollArea>

      {/* Source lists link */}
      <SourceListsLink />

      {/* User profile at bottom */}
      <div className="border-t border-sidebar-border p-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
            {user?.display_name?.charAt(0).toUpperCase() ?? user?.username?.charAt(0).toUpperCase() ?? "U"}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium text-sidebar-foreground">
              {user?.display_name ?? user?.username ?? "Пользователь"}
            </div>
            <div className="truncate text-xs text-muted-foreground">
              {user?.username}
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
            onClick={onLogout}
            title="Выйти"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
