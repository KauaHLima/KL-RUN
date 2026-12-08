'use client';

import * as React from 'react';
import { Trophy } from 'lucide-react';
import { RECORD_DISTANCES, type RecordDistanceKey } from '@/domain/metrics/metrics';
import { formatPaceSecPerKm } from '@/domain/shared/units';
import { EmptyState } from '@/components/ui/state-panel';
import type {
  ProgressActivityPoint,
  ThreeKmEvolutionPoint,
} from '@/modules/progress/service';

type PeriodRange = '7d' | '4w' | '1y';
type MetricTab = 'distance' | 'time' | 'pace';

interface ChartBucket {
  label: string;
  distanceM: number;
  durationS: number;
}

const MONTH_SHORT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

function formatDurationHms(totalSec: number): string {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatIsoPtBr(iso: string): string {
  const parts = iso.slice(0, 10).split('-');
  if (parts.length !== 3) return iso;
  const [y, m, d] = parts;
  return `${d}/${m}/${y}`;
}

function addDaysIso(baseIso: string, deltaDays: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, (d ?? 1) + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function buildBuckets(
  points: readonly ProgressActivityPoint[],
  todayIso: string,
  period: PeriodRange,
): ChartBucket[] {
  if (period === '7d') {
    const buckets: ChartBucket[] = [];
    for (let i = 6; i >= 0; i -= 1) {
      const iso = addDaysIso(todayIso, -i);
      const dayMatches = points.filter((p) => p.dateIso === iso);
      buckets.push({
        label: `${iso.slice(8, 10)}/${iso.slice(5, 7)}`,
        distanceM: dayMatches.reduce((a, b) => a + b.distanceM, 0),
        durationS: dayMatches.reduce((a, b) => a + b.durationS, 0),
      });
    }
    return buckets;
  }

  if (period === '4w') {
    const buckets: ChartBucket[] = [];
    for (let w = 3; w >= 0; w -= 1) {
      const endIso = addDaysIso(todayIso, -w * 7);
      const startIso = addDaysIso(endIso, -6);
      const matches = points.filter((p) => p.dateIso >= startIso && p.dateIso <= endIso);
      buckets.push({
        label: `S${4 - w}`,
        distanceM: matches.reduce((a, b) => a + b.distanceM, 0),
        durationS: matches.reduce((a, b) => a + b.durationS, 0),
      });
    }
    return buckets;
  }

  const [ty, tm] = todayIso.split('-').map(Number);
  const buckets: ChartBucket[] = [];
  for (let i = 11; i >= 0; i -= 1) {
    const dt = new Date(Date.UTC(ty ?? 2026, (tm ?? 1) - 1 - i, 1));
    const ym = dt.toISOString().slice(0, 7);
    const matches = points.filter((p) => p.dateIso.startsWith(ym));
    buckets.push({
      label: MONTH_SHORT[dt.getUTCMonth()] ?? ym.slice(5, 7),
      distanceM: matches.reduce((a, b) => a + b.distanceM, 0),
      durationS: matches.reduce((a, b) => a + b.durationS, 0),
    });
  }
  return buckets;
}

function getBucketMetricValue(bucket: ChartBucket, metric: MetricTab): number {
  if (metric === 'distance') return bucket.distanceM / 1000;
  if (metric === 'time') return bucket.durationS / 60;
  if (bucket.distanceM <= 0 || bucket.durationS <= 0) return 0;
  return Math.round((bucket.durationS * 1000) / bucket.distanceM);
}

function formatBucketTooltip(bucket: ChartBucket, metric: MetricTab): string {
  if (metric === 'distance') {
    return `${(bucket.distanceM / 1000).toFixed(1).replace('.', ',')} km`;
  }
  if (metric === 'time') {
    return `${Math.round(bucket.durationS / 60)} min`;
  }
  const pace = getBucketMetricValue(bucket, 'pace');
  return pace > 0 ? formatPaceSecPerKm(pace) : '—';
}

export function AthleteProgressView({
  todayIso,
  activityPoints,
  adherencePercent,
  nextGoal,
  threeKmEvolution,
  currentRecords,
  recordHistory,
}: {
  todayIso: string;
  activityPoints: ProgressActivityPoint[];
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
  const [period, setPeriod] = React.useState<PeriodRange>('4w');
  const [metric, setMetric] = React.useState<MetricTab>('distance');

  const buckets = React.useMemo(
    () => buildBuckets(activityPoints, todayIso, period),
    [activityPoints, todayIso, period],
  );

  const totalDistanceM = React.useMemo(
    () => buckets.reduce((acc, b) => acc + b.distanceM, 0),
    [buckets],
  );
  const totalDurationS = React.useMemo(
    () => buckets.reduce((acc, b) => acc + b.durationS, 0),
    [buckets],
  );

  const weeksInPeriod = period === '7d' ? 1 : period === '4w' ? 4 : 52;
  const monthsInPeriod = period === '7d' ? 0.25 : period === '4w' ? 1 : 12;
  const weeklyAvgKm = totalDistanceM / 1000 / weeksInPeriod;
  const monthlyAvgKm = totalDistanceM / 1000 / monthsInPeriod;

  const maxVal = React.useMemo(() => {
    const vals = buckets.map((b) => getBucketMetricValue(b, metric));
    return Math.max(...vals, 1);
  }, [buckets, metric]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label="Período de análise"
          className="inline-flex rounded-[var(--radius-md)] border border-border bg-surface p-1"
        >
          {(
            [
              ['7d', '7d'],
              ['4w', '4sem'],
              ['1y', '1a'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={period === id}
              onClick={() => setPeriod(id)}
              className={`rounded-[var(--radius-sm)] px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                period === id
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <a
          href="#recordes-pessoais"
          className="inline-flex items-center gap-1.5 rounded-[var(--radius-md)] border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-surface-muted"
        >
          <Trophy className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          <span>Recordes pessoais</span>
        </a>
      </div>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-[var(--radius-lg)] border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground">Distância total</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums">
            {(totalDistanceM / 1000).toFixed(1).replace('.', ',')} km
          </p>
        </div>
        <div className="rounded-[var(--radius-lg)] border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground">Média semanal</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums">
            {weeklyAvgKm.toFixed(1).replace('.', ',')} km
          </p>
        </div>
        <div className="rounded-[var(--radius-lg)] border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground">Média mensal</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums">
            {monthlyAvgKm.toFixed(1).replace('.', ',')} km
          </p>
        </div>
      </section>

      <section className="space-y-4 rounded-[var(--radius-lg)] border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div role="tablist" aria-label="Métrica do gráfico" className="flex gap-1">
            {(
              [
                ['distance', 'Distância'],
                ['time', 'Tempo'],
                ['pace', 'Ritmo'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={metric === id}
                onClick={() => setMetric(id)}
                className={`rounded-[var(--radius-md)] px-3 py-1.5 text-xs font-semibold transition-colors ${
                  metric === id
                    ? 'bg-accent text-accent-foreground'
                    : 'text-muted-foreground hover:bg-surface-muted hover:text-foreground'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="tabular-nums text-xs text-muted-foreground">
            Aderência: <strong>{adherencePercent}%</strong>
            {totalDurationS > 0 ? ` · ${Math.round(totalDurationS / 60)} min` : ''}
          </span>
        </div>

        <div
          role="img"
          aria-label="Gráfico de barras de evolução de treino"
          className="flex h-44 items-end gap-2 border-b border-border pt-4 pb-2"
        >
          {buckets.map((bucket, idx) => {
            const val = getBucketMetricValue(bucket, metric);
            const heightPct = val > 0 ? Math.max(8, Math.round((val / maxVal) * 100)) : 2;
            const tooltip = formatBucketTooltip(bucket, metric);
            return (
              <div
                key={`${bucket.label}-${idx}`}
                className="flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                title={`${bucket.label}: ${tooltip}`}
              >
                <div className="flex w-full flex-1 items-end justify-center">
                  <div
                    className={`w-full max-w-8 rounded-t-[var(--radius-sm)] transition-all ${
                      val > 0 ? 'bg-primary' : 'bg-surface-muted'
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <span className="tabular-nums text-[10px] text-muted-foreground">
                  {bucket.label}
                </span>
              </div>
            );
          })}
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

      {threeKmEvolution.length > 0 ? (
        <section className="rounded-[var(--radius-lg)] border border-border bg-surface p-5">
          <h2 className="mb-3 text-base font-semibold">Evolução no teste de 3 km</h2>
          <ul className="flex flex-wrap gap-3 tabular-nums text-xs text-muted-foreground">
            {threeKmEvolution.map((p) => (
              <li key={p.testedOn} className="rounded-[var(--radius-sm)] border border-border px-2.5 py-1">
                {formatIsoPtBr(p.testedOn)}: <strong>{formatPaceSecPerKm(p.paceSecPerKm)}</strong> ({formatDurationHms(p.durationS)})
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section
        id="recordes-pessoais"
        className="scroll-mt-20 rounded-[var(--radius-lg)] border border-border bg-surface p-5"
      >
        <h2 className="mb-3 text-base font-semibold">Recordes pessoais</h2>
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
              <li
                key={`${item.distanceKey}-${idx}`}
                className="flex justify-between py-2 tabular-nums"
              >
                <span>
                  <strong>{item.distanceKey}</strong> — {formatDurationHms(item.durationS)}
                </span>
                <span className="text-muted-foreground">
                  {formatIsoPtBr(item.achievedAtIso)} {item.isCurrent ? '(atual)' : ''}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-4">
            <EmptyState
              title="Sem recordes registrados"
              description="Registre corridas ou importe arquivos FIT/GPX para acompanhar seus recordes."
            />
          </div>
        )}
      </section>
    </div>
  );
}
