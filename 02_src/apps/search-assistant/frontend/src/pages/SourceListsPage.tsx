import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import type { SourceList } from "@/types";
import {
  ArrowLeft,
  Plus,
  Trash2,
  ChevronDown,
  Upload,
  X,
  Check,
  Pencil,
  Database,
} from "lucide-react";

/* ---------- Inline name editor ---------- */

function InlineName({
  value,
  onSave,
}: {
  value: string;
  onSave: (v: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  function save() {
    const trimmed = draft.trim();
    if (trimmed && trimmed !== value) onSave(trimmed);
    else setDraft(value);
    setEditing(false);
  }

  if (editing) {
    return (
      <div className="flex items-center gap-2">
        <input
          ref={inputRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={save}
          onKeyDown={(e) => {
            if (e.key === "Enter") save();
            if (e.key === "Escape") {
              setDraft(value);
              setEditing(false);
            }
          }}
          className="h-8 rounded-lg border border-primary/30 bg-transparent px-3 text-sm font-semibold text-foreground outline-none ring-ring focus:ring-1"
        />
        <button
          type="button"
          onClick={save}
          className="flex h-7 w-7 items-center justify-center rounded-md text-primary hover:bg-primary/10"
        >
          <Check className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div
      className="group flex cursor-pointer items-center gap-2"
      onClick={() => setEditing(true)}
    >
      <span className="text-sm font-semibold text-foreground">{value}</span>
      <Pencil className="h-3 w-3 text-muted-foreground/0 transition-colors group-hover:text-muted-foreground/60" />
    </div>
  );
}

/* ---------- Expanded source list detail ---------- */

function SourceListDetail({
  sourceList,
  onUpdate,
  onDelete,
}: {
  sourceList: SourceList;
  onUpdate: () => void;
  onDelete: () => void;
}) {
  const [urls, setUrls] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [newUrls, setNewUrls] = useState("");
  const [adding, setAdding] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadDetail = useCallback(async () => {
    try {
      setLoading(true);
      const detail = await api.getSourceList(sourceList.id);
      setUrls(detail.urls ?? []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [sourceList.id]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  async function handleAddUrls() {
    const lines = newUrls
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;
    setAdding(true);
    try {
      const merged = [...urls, ...lines];
      await api.updateSourceList(sourceList.id, { urls: merged });
      setNewUrls("");
      await loadDetail();
      onUpdate();
    } catch {
      // ignore
    } finally {
      setAdding(false);
    }
  }

  async function handleDeleteUrl(index: number) {
    const updated = urls.filter((_, i) => i !== index);
    try {
      await api.updateSourceList(sourceList.id, { urls: updated });
      setUrls(updated);
      onUpdate();
    } catch {
      // ignore
    }
  }

  async function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await api.importSourceListFile(sourceList.id, file);
      await loadDetail();
      onUpdate();
    } catch {
      // ignore
    }
    // Reset input
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleRename(name: string) {
    try {
      await api.updateSourceList(sourceList.id, { name });
      onUpdate();
    } catch {
      // ignore
    }
  }

  return (
    <div className="space-y-4 rounded-b-xl border-x border-b bg-card/50 px-5 pb-5 pt-4">
      {/* Name editor */}
      <div className="flex items-center justify-between">
        <InlineName value={sourceList.name} onSave={handleRename} />
        <Button
          variant="ghost"
          size="sm"
          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
          onClick={onDelete}
        >
          <Trash2 className="mr-1.5 h-3.5 w-3.5" />
          Удалить набор
        </Button>
      </div>

      {/* URL list */}
      {loading ? (
        <div className="py-4 text-center text-sm text-muted-foreground">
          Загрузка...
        </div>
      ) : (
        <div className="space-y-1">
          {urls.length === 0 && (
            <div className="py-3 text-center text-sm text-muted-foreground">
              Нет URL. Добавьте вручную или импортируйте файл.
            </div>
          )}
          {urls.map((url, i) => (
            <div
              key={`${url}-${i}`}
              className="group flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-accent/50"
            >
              <span className="min-w-0 flex-1 truncate text-foreground/80">
                {url}
              </span>
              <button
                type="button"
                onClick={() => handleDeleteUrl(i)}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded opacity-0 transition-opacity hover:bg-destructive/10 group-hover:opacity-100"
              >
                <X className="h-3 w-3 text-destructive" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Add URLs */}
      <div className="space-y-2">
        <textarea
          value={newUrls}
          onChange={(e) => setNewUrls(e.target.value)}
          placeholder="Введите URL (по одному на строку)..."
          rows={3}
          className="w-full resize-none rounded-lg border bg-background px-3 py-2 text-sm outline-none ring-ring placeholder:text-muted-foreground focus:ring-1"
        />
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            onClick={handleAddUrls}
            disabled={adding || !newUrls.trim()}
            className="gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" />
            Добавить URL
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.csv"
            className="hidden"
            onChange={handleImportFile}
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            className="gap-1.5"
          >
            <Upload className="h-3.5 w-3.5" />
            Импорт из файла
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ---------- Source list row ---------- */

function SourceListRow({
  sourceList,
  isExpanded,
  onToggle,
  onUpdate,
  onDelete,
}: {
  sourceList: SourceList;
  isExpanded: boolean;
  onToggle: () => void;
  onUpdate: () => void;
  onDelete: () => void;
}) {
  const date = new Date(sourceList.created_at).toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="overflow-hidden rounded-xl border transition-shadow hover:shadow-sm">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center gap-4 bg-card px-5 py-4 text-left transition-colors hover:bg-accent/30"
      >
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
          <Database className="h-4 w-4 text-primary" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-foreground">
            {sourceList.name}
          </div>
          <div className="mt-0.5 text-xs text-muted-foreground">
            {sourceList.url_count} URL &middot; {date}
          </div>
        </div>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${
            isExpanded ? "rotate-180" : ""
          }`}
        />
      </button>
      {isExpanded && (
        <SourceListDetail
          sourceList={sourceList}
          onUpdate={onUpdate}
          onDelete={onDelete}
        />
      )}
    </div>
  );
}

/* ---------- Create dialog ---------- */

function CreateSourceListForm({
  onCreated,
  onCancel,
}: {
  onCreated: () => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [urlsText, setUrlsText] = useState("");
  const [creating, setCreating] = useState(false);

  async function handleCreate() {
    if (!name.trim()) return;
    setCreating(true);
    try {
      const urls = urlsText
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean);
      await api.createSourceList(name.trim(), urls);
      onCreated();
    } catch {
      // ignore
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="rounded-xl border bg-card p-5 shadow-sm">
      <h3 className="mb-4 text-sm font-bold text-foreground">
        Новый набор источников
      </h3>
      <div className="space-y-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">
            Название
          </label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Например: Финтех-компании"
            className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none ring-ring placeholder:text-muted-foreground focus:ring-1"
            autoFocus
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">
            URL (по одному на строку, необязательно)
          </label>
          <textarea
            value={urlsText}
            onChange={(e) => setUrlsText(e.target.value)}
            placeholder={"https://example.com\nhttps://example.org"}
            rows={4}
            className="w-full resize-none rounded-lg border bg-background px-3 py-2 text-sm outline-none ring-ring placeholder:text-muted-foreground focus:ring-1"
          />
        </div>
        <div className="flex items-center justify-end gap-2 pt-1">
          <Button variant="ghost" size="sm" onClick={onCancel}>
            Отмена
          </Button>
          <Button
            size="sm"
            onClick={handleCreate}
            disabled={creating || !name.trim()}
          >
            Создать
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ---------- Page ---------- */

export function SourceListsPage() {
  const navigate = useNavigate();
  const [sourceLists, setSourceLists] = useState<SourceList[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const fetchLists = useCallback(async () => {
    try {
      setLoading(true);
      const data = await api.getSourceLists();
      setSourceLists(data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchLists();
  }, [fetchLists]);

  async function handleDelete(id: string) {
    try {
      await api.deleteSourceList(id);
      setSourceLists((prev) => prev.filter((sl) => sl.id !== id));
      if (expandedId === id) setExpandedId(null);
    } catch {
      // ignore
    }
  }

  return (
    <div className="flex h-screen flex-col bg-background">
      {/* Header */}
      <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-background/80 px-6 backdrop-blur-sm">
        <button
          type="button"
          onClick={() => navigate("/")}
          className="flex h-8 w-8 items-center justify-center rounded-lg transition-colors hover:bg-accent"
        >
          <ArrowLeft className="h-4 w-4 text-foreground" />
        </button>
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
          <Database className="h-4 w-4 text-primary" />
        </div>
        <h1 className="text-base font-bold tracking-tight text-foreground">
          Наборы источников
        </h1>
      </header>

      {/* Content */}
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-2xl space-y-4 p-6">
          {/* Actions */}
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Управляйте наборами URL для целевого поиска
            </p>
            {!showCreate && (
              <Button
                size="sm"
                onClick={() => setShowCreate(true)}
                className="gap-1.5"
              >
                <Plus className="h-3.5 w-3.5" />
                Создать набор
              </Button>
            )}
          </div>

          {/* Create form */}
          {showCreate && (
            <CreateSourceListForm
              onCreated={() => {
                setShowCreate(false);
                void fetchLists();
              }}
              onCancel={() => setShowCreate(false)}
            />
          )}

          {/* List */}
          {loading && sourceLists.length === 0 && (
            <div className="py-12 text-center text-sm text-muted-foreground">
              Загрузка...
            </div>
          )}
          {!loading && sourceLists.length === 0 && !showCreate && (
            <div className="py-12 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/5">
                <Database className="h-6 w-6 text-primary/40" />
              </div>
              <p className="text-sm font-medium text-foreground/60">
                Наборов пока нет
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Создайте первый набор источников для целевого поиска
              </p>
            </div>
          )}
          <div className="space-y-3">
            {sourceLists.map((sl) => (
              <SourceListRow
                key={sl.id}
                sourceList={sl}
                isExpanded={expandedId === sl.id}
                onToggle={() =>
                  setExpandedId((prev) => (prev === sl.id ? null : sl.id))
                }
                onUpdate={fetchLists}
                onDelete={() => handleDelete(sl.id)}
              />
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
