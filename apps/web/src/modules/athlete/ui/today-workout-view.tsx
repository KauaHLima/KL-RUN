import Link from 'next/link';
import { formatWorkoutPreview } from '@/domain/workouts/preview';
import { formatPaceSecPerKm } from '@/domain/shared/units';
import type { AthleteGoalView, AthleteWorkoutView } from '@/modules/athlete/service';
import { SendToGarminButton } from '@/modules/garmin/ui/send-to-garmin-button';

const ZONE_COLOR_CLASS: Record<number, string> = {
  1: 'bg-zone-1 text-white',
  2: 'bg-zone-2 text-white',
  3: 'bg-zone-3 text-white',
  4: 'bg-zone-4 text-white',
  5: 'bg-zone-5 text-white',
};

export function TodayWorkoutView({
  todayIso,
  workout,
  nextGoal,
}: {
  todayIso: string;
  workout: AthleteWorkoutView | null;
  nextGoal: AthleteGoalView | null;
}) {
  const previewLines = workout
    ? formatWorkoutPreview(workout.structure, workout.zones)
    : [];

  return (
    <div className="space-y-6">
      {nextGoal ? (
        <section className="flex items-center justify-between rounded-[var(--radius-lg)] border border-border bg-surface p-4 text-sm">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Próxima prova</p>
            <p className="font-semibold">{nextGoal.name}</p>
          </div>
          <span className="rounded-full bg-accent px-3 py-1 tabular-nums text-xs font-bold text-accent-foreground">
            {nextGoal.countdownDays === 0
              ? 'É hoje'
              : `Faltam ${nextGoal.countdownDays} dia(s)`}
          </span>
        </section>
      ) : null}

      {!workout || workout.type === 'rest' ? (
        <section className="rounded-[var(--radius-lg)] border border-dashed border-border bg-surface p-6">
          <p className="tabular-nums text-xs text-muted-foreground">{todayIso}</p>
          <h2 className="mt-1 text-lg font-bold">Dia de descanso</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Nenhum treino prescrito para hoje. Aproveite para recuperar ou confira a aba Semana.
          </p>
          <Link
            href="/semana"
            className="mt-4 inline-flex h-10 items-center rounded-[var(--radius-md)] border border-border px-4 text-sm font-semibold hover:bg-surface-muted"
          >
            Ver semana
          </Link>
        </section>
      ) : (
        <article className="space-y-5 rounded-[var(--radius-lg)] border border-border bg-surface p-5">
          <header className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="tabular-nums text-xs text-muted-foreground">{workout.scheduledOn}</p>
              <h2 className="mt-0.5 text-xl font-bold">{workout.title}</h2>
              <p className="mt-1 tabular-nums text-sm text-muted-foreground">
                {(workout.plannedDistanceM / 1000).toFixed(2).replace('.', ',')} km •{' '}
                {Math.round(workout.plannedDurationS / 60)} min
              </p>
            </div>
            <span className="rounded-full border border-border px-2.5 py-0.5 text-xs font-semibold">
              {workout.status}
            </span>
          </header>

          {workout.zones.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {workout.zones.map((z) => (
                <span
                  key={z.z}
                  className={`rounded px-2 py-0.5 tabular-nums text-[11px] font-semibold ${ZONE_COLOR_CLASS[z.z] ?? 'bg-surface-muted'}`}
                >
                  Z{z.z}: {formatPaceSecPerKm(z.min_s_km)}–{formatPaceSecPerKm(z.max_s_km)}
                </span>
              ))}
            </div>
          ) : null}

          <ol className="space-y-2 border-t border-border pt-4 text-sm">
            {previewLines.map((line, index) => (
              <li
                key={index}
                className="rounded-[var(--radius-md)] border border-border bg-background px-3 py-2.5 tabular-nums"
              >
                <span className="mr-2 font-bold text-primary">{index + 1}.</span>
                {line}
              </li>
            ))}
          </ol>

          {workout.coachNotes ? (
            <p className="rounded-[var(--radius-md)] bg-surface-muted/60 p-3 text-xs text-foreground">
              <strong>Observação do treinador:</strong> {workout.coachNotes}
            </p>
          ) : null}

          <div className="space-y-2 pt-2">
            <Link
              href={`/registrar?workoutId=${workout.id}`}
              className="inline-flex h-11 w-full items-center justify-center rounded-[var(--radius-md)] bg-primary px-5 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              Registrar corrida
            </Link>
            <SendToGarminButton workoutId={workout.id} />
          </div>
        </article>
      )}
    </div>
  );
}
