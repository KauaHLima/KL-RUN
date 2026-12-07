import { RECORD_DISTANCES, type RecordDistanceKey } from '@/domain/metrics/metrics';
import { formatPaceSecPerKm } from '@/domain/shared/units';
import { EmptyState } from '@/components/ui/state-panel';
import type { ThreeKmEvolutionPoint } from '@/modules/progress/service';

function formatDurationHms(totalSec: number): string {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function ThreeKmChart({ points }: { points: ThreeKmEvolutionPoint[] }) {
  if (points.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Nenhum teste de 3 km registrado ainda.
      </p>
    );
  }

  const maxPace = Math.max(...points.map((p) => p.paceSecPerKm), 300);
  const minPace = Math.min(...points.map((p) => p.paceSecPerKm), 240);
  const span = Math.max(1, maxPace - minPace);

  const coords = points.map((p, idx) => {
    const x = points.length === 1 ? 150 : 20 + (idx / (points.length - 1)) * 260;
    const y = 90 - ((maxPace - p.paceSecPerKm) / span) * 70;
    return { x, y, ...p };
  });

  const polyline = coords.map((c) => `${c.x},${c.y}`).join(' ');

  return (
    <div className="space-y-2">
      <svg
        viewBox="0 0 300 110"
        role="img"
        aria-label="Evolução do ritmo no teste de 3 km"
        className="h-32 w-full"
      >
        <polyline
          fill="none"
          stroke="var(--primary)"
          strokeWidth="2.5"
          points={polyline}
        />
        {coords.map((c) => (
          <circle key={c.testedOn} cx={c.x} cy={c.y} r="4" fill="var(--accent)" stroke="var(--foreground)" strokeWidth="1.5" />
        ))}
      </svg>
      <ul className="flex flex-wrap gap-3 tabular-nums text-xs text-muted-foreground">
        {points.map((p) => (
          <li key={p.testedOn}>
            {p.testedOn}: <strong>{formatPaceSecPerKm(p.paceSecPerKm)}</strong> ({formatDurationHms(p.durationS)})
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AthleteProgressView({
  weeklyDistanceM,
  monthlyDistanceM,
  avgPaceSecPerKm,
  adherencePercent,
  nextGoal,
  threeKmEvolution,
  currentRecords,
  recordHistory,
}: {
  weeklyDistanceM: number;
  monthlyDistanceM: number;
  avgPaceSecPerKm: number | null;
  adherencePercent: number;
  nextGoal: { name: string; raceDate: string; countdownDays: number } | null;
  threeKmEvolution: ThreeKmEvolutionPoint[];
  currentRecords: Record<RecordDistanceKey, { durationS: number } | null>;
  recordHistory: {
    distanceKey: RecordDistanceKey;
    durationS: number;
    achievedAtIso: string;
    isCurrent: boolean;
  }[];
}) {
  return (
    <div className="space-y-6">
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-[var(--radius-lg)] border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground">Volume semanal</p>
          <p className="mt-1 font-display text-xl font-bold tabular-nums">
            {(weeklyDistanceM / 1000).toFixed(1).replace('.', ',')} km
          </p>
        </div>
        <div className="rounded-[var(--radius-lg)] border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground">Volume mensal</p>
          <p className="mt-1 font-display text-xl font-bold tabular-nums">
            {(monthlyDistanceM / 1000).toFixed(1).replace('.', ',')} km
          </p>
        </div>
        <div className="rounded-[var(--radius-lg)] border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground">Ritmo médio</p>
          <p className="mt-1 font-display text-xl font-bold tabular-nums">
            {avgPaceSecPerKm ? formatPaceSecPerKm(avgPaceSecPerKm) : '--:--/km'}
          </p>
        </div>
        <div className="rounded-[var(--radius-lg)] border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground">Aderência</p>
          <p className="mt-1 font-display text-xl font-bold tabular-nums">
            {adherencePercent}%
          </p>
        </div>
      </section>

      {nextGoal ? (
        <section className="flex items-center justify-between rounded-[var(--radius-lg)] border border-border bg-surface p-4 text-sm">
          <div>
            <p className="text-xs text-muted-foreground">Próxima prova</p>
            <p className="font-semibold">{nextGoal.name}</p>
          </div>
          <span className="rounded-full bg-accent px-3 py-1 tabular-nums text-xs font-bold text-accent-foreground">
            Faltam {nextGoal.countdownDays} d
          </span>
        </section>
      ) : null}

      <section className="rounded-[var(--radius-lg)] border border-border bg-surface p-5">
        <h2 className="mb-3 text-base font-semibold">Evolução no teste de 3 km</h2>
        <ThreeKmChart points={threeKmEvolution} />
      </section>

      <section className="rounded-[var(--radius-lg)] border border-border bg-surface p-5">
        <h2 className="mb-3 text-base font-semibold">Recordes pessoais (best_efforts)</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {RECORD_DISTANCES.map((key) => {
            const pr = currentRecords[key];
            return (
              <div key={key} className="rounded-[var(--radius-md)] border border-border p-3">
                <p className="text-xs font-semibold text-muted-foreground">{key}</p>
                <p className="mt-1 font-display text-lg font-bold tabular-nums">
                  {pr ? formatDurationHms(pr.durationS) : '—'}
                </p>
              </div>
            );
          })}
        </div>

        {recordHistory.length > 0 ? (
          <ul className="mt-4 divide-y divide-border text-xs">
            {recordHistory.map((item, idx) => (
              <li key={`${item.distanceKey}-${idx}`} className="flex justify-between py-2 tabular-nums">
                <span>
                  <strong>{item.distanceKey}</strong> — {formatDurationHms(item.durationS)}
                </span>
                <span className="text-muted-foreground">
                  {item.achievedAtIso} {item.isCurrent ? '(atual)' : ''}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-4">
            <EmptyState
              title="Sem recordes registrados"
              description="Importe arquivos FIT ou GPX para calcular seus melhores tempos automaticamente."
            />
          </div>
        )}
      </section>
    </div>
  );
}
