export default function AthleteLoading() {
  return (
    <div aria-busy="true" aria-label="Carregando treino" className="space-y-5 animate-pulse">
      <div className="h-7 w-40 rounded-[var(--radius-md)] bg-surface-muted" />
      <div className="h-44 rounded-[var(--radius-lg)] border border-border bg-surface" />
      <div className="space-y-3">
        <div className="h-16 rounded-[var(--radius-lg)] border border-border bg-surface" />
        <div className="h-16 rounded-[var(--radius-lg)] border border-border bg-surface" />
      </div>
    </div>
  );
}
