export function ContinuityNote({ children }: { children: React.ReactNode }) {
  return (
    <div className="continuity">
      <span className="continuity-mark" />
      <div className="continuity-text">{children}</div>
    </div>
  );
}
