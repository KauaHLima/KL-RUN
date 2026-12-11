import { calculatePaceZones, selectBestPbForZones } from '@/lib/paceZones';

export function PaceZonesTable({
  records,
}: {
  records: ReadonlyArray<{ distanceKey: string; durationS: number }>;
}) {
  const bestPb = selectBestPbForZones(records);
  const result = bestPb ? calculatePaceZones(bestPb.distanceM, bestPb.durationS) : null;

  return (
    <section className="space-y-3 border-t border-border pt-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-bold tracking-tight">Zonas de Ritmo</h3>
          <p className="text-xs text-muted-foreground">
            {bestPb && result
              ? `Calculado via VDOT (${result.vdot}) a partir do PB de ${bestPb.distanceKey}`
              : 'Cadastre um PB (5K ou 10K) para gerar suas zonas automaticamente.'}
          </p>
        </div>
        {result ? (
          <span className="tabular-nums text-xs font-semibold text-primary">
            VDOT {result.vdot}
          </span>
        ) : null}
      </div>

      {result ? (
        <ul className="divide-y divide-border border-y border-border">
          {result.zones.map((z) => (
            <li
              key={z.code}
              className="flex items-center justify-between gap-3 py-2.5 text-sm"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: z.color }}
                />
                <span className="font-display text-xs font-bold text-foreground">{z.code}</span>
                <span className="truncate text-xs text-muted-foreground">{z.label}</span>
              </div>
              <span className="shrink-0 font-display text-xs font-bold tabular-nums text-foreground">
                {z.formattedRange}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
