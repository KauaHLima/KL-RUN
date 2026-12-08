export default function CoachLoading() {
  return (
    <div aria-busy="true" aria-label="Carregando painel" className="space-y-6 animate-pulse">
      <div className="h-8 w-48 rounded-[var(--radius-md)] bg-surface-muted" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="h-28 rounded-[var(--radius-lg)] border border-border bg-surface" />
        <div className="h-28 rounded-[var(--radius-lg)] border border-border bg-surface" />
        <div className="h-28 rounded-[var(--radius-lg)] border border-border bg-surface" />
      </div>
      <div className="h-56 rounded-[var(--radius-lg)] border border-border bg-surface" />
    </div>
  );
}
