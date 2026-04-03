import { useState } from "react";
import { CheckCircle2, Loader2, Search, Settings, ChevronDown } from "lucide-react";

interface SearchStatusCardProps {
  text: string;
  /** True only when the message is currently streaming */
  isLive?: boolean;
}

export function SearchStatusCard({ text, isLive = false }: SearchStatusCardProps) {
  const [expanded, setExpanded] = useState(false);

  // Strip markdown italic/bold markers throughout
  const cleanText = text
    .replace(/\*\*([^*]+)\*\*/g, "$1")  // **bold** → bold
    .replace(/\*([^*]+)\*/g, "$1")       // *italic* → italic
    .replace(/^\*+\s*/, "")              // leading stray *
    .replace(/\s*\*+$/, "")              // trailing stray *
    .trim();

  const isComplete = /готов|завершен|завершён|найден|результат|complete/i.test(cleanText);
  const isSearch = /поиск|ищ|search|запрос|запуска/i.test(cleanText);

  // Extract emoji prefix
  const emojiMatch = cleanText.match(/^([\p{Emoji_Presentation}\p{Extended_Pictographic}]\s*)/u);
  const emoji = emojiMatch ? emojiMatch[1] : "";
  const mainText = emoji ? cleanText.slice(emoji.length) : cleanText;

  // Split summary / detail
  const splitIdx = mainText.search(/[:\u2014\u2013\u002D]\s/);
  const summary = splitIdx > 0 ? mainText.slice(0, splitIdx) : mainText;
  const detail = splitIdx > 0 ? mainText.slice(splitIdx + 2) : "";

  const Icon = isComplete ? CheckCircle2 : isSearch ? Search : Settings;
  const iconColor = isComplete ? "text-green-600" : "text-primary";

  // Show spinner only if message is live (currently streaming), otherwise static icon
  const showSpinner = isLive && !isComplete;

  return (
    <div
      className={`my-2 rounded-lg border bg-muted/40 transition-all ${
        showSpinner ? "animate-search-pulse" : ""
      }`}
    >
      <button
        onClick={() => detail && setExpanded(!expanded)}
        className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left"
      >
        {showSpinner ? (
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-primary" />
        ) : (
          <Icon className={`h-3.5 w-3.5 shrink-0 ${iconColor}`} />
        )}
        <span className="flex-1 truncate text-xs font-medium text-foreground/70">
          {emoji}{summary}
        </span>
        {detail && (
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform duration-200 ${
              expanded ? "chevron-open" : "chevron-closed"
            }`}
          />
        )}
      </button>
      {expanded && detail && (
        <div className="border-t border-border/50 px-3 py-2.5">
          <p className="font-mono text-xs leading-relaxed text-muted-foreground">
            {detail}
          </p>
        </div>
      )}
    </div>
  );
}
