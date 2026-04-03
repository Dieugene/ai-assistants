export function ThinkingIndicator() {
  return (
    <div className="flex flex-col gap-2.5 py-2">
      <div className="shimmer-line h-3 w-3/4" />
      <div className="shimmer-line h-3 w-1/2" />
      <div className="shimmer-line h-3 w-2/3" />
      <span className="mt-1 text-xs text-muted-foreground/60">
        Ассистент анализирует...
      </span>
    </div>
  );
}
