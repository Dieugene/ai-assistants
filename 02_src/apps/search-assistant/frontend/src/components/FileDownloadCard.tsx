import { useState } from "react";
import { Download, FileSpreadsheet, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface FileDownloadCardProps {
  href: string;
  filename?: string;
}

export function FileDownloadCard({ href, filename }: FileDownloadCardProps) {
  const displayName = filename || "Отчёт";
  const isExcel = /excel|xlsx|скачать/i.test(displayName) || href.includes("/api/files/");
  const [status, setStatus] = useState<"idle" | "loading" | "done">("idle");

  async function handleDownload() {
    setStatus("loading");
    try {
      const token = localStorage.getItem("token");
      const resp = await fetch(href, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);

      const blob = await resp.blob();
      const contentDisposition = resp.headers.get("content-disposition");
      let fname = "report.xlsx";
      if (contentDisposition) {
        const match = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
        if (match?.[1]) fname = match[1].replace(/['"]/g, "");
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fname;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setStatus("done");
      setTimeout(() => setStatus("idle"), 2000);
    } catch (e) {
      console.error("Download failed:", e);
      setStatus("idle");
    }
  }

  return (
    <div className="my-2 flex items-center gap-3 rounded-xl border bg-card p-3 shadow-sm transition-all hover:shadow-md hover:scale-[1.01]">
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
          isExcel ? "bg-green-50 text-green-600" : "bg-primary/10 text-primary"
        }`}
      >
        <FileSpreadsheet className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{displayName}</p>
        <div className="mt-0.5 flex items-center gap-2">
          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            XLSX
          </span>
          <span className="text-xs text-muted-foreground">Готов к скачиванию</span>
        </div>
      </div>
      <Button
        size="sm"
        className="gap-1.5 rounded-lg"
        onClick={handleDownload}
        disabled={status === "loading"}
      >
        {status === "loading" ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : status === "done" ? (
          <Check className="h-3.5 w-3.5" />
        ) : (
          <Download className="h-3.5 w-3.5" />
        )}
        {status === "done" ? "Готово" : "Скачать"}
      </Button>
    </div>
  );
}
