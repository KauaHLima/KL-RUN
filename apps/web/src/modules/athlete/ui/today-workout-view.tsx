import Link from 'next/link';
import { Watch } from 'lucide-react';
import { formatPaceSecPerKm } from '@/domain/shared/units';
import { resolveStepTargetType, resolveStepZone } from '@/domain/workouts/schema';
import {
  formatStepSummary,
  getStepVisualZone,
  STEP_KIND_LABELS,
  WorkoutStrip,
  ZONE_BORDER_CLASS,
} from '@/components/workouts/workout-strip';
import type { AthleteGoalView, AthleteWorkoutView } from '@/modules/athlete/service';
import { SendToGarminButton } from '@/modules/garmin/ui/send-to-garmin-button';

const STATUS_LABELS: Record<AthleteWorkoutView['status'], string> = {
  planned: 'Planejado',
  done: 'Concluído',
  partial: 'Parcial',
  skipped: 'Pulado',
};

function formatIsoPtBr(iso: string): string {
  const parts = iso.slice(0, 10).split('-');
  if (parts.length !== 3) return iso;
  const [y, m, d] = parts;
  return `${d}/${m}/${y}`;
}

function resolveTargetPaceLabel(workout: AthleteWorkoutView): string {
  if (workout.plannedDistanceM > 0 && workout.plannedDurationS > 0) {
    const secPerKm = Math.round((workout.plannedDurationS * 1000) / workout.plannedDistanceM);
    return formatPaceSecPerKm(secPerKm);
  }
  const firstWork = workout.structure.steps
    .flatMap((s) => (s.kind === 'repeat' ? s.steps : [s]))
    .find((s) => s.kind === 'work');
  if (firstWork && resolveStepTargetType(firstWork) === 'pace' && firstWork.target_pace_s_per_km != null) {
    return formatPaceSecPerKm(firstWork.target_pace_s_per_km);
  }
  const workZoneNum = firstWork ? resolveStepZone(firstWork) : null;
  const targetZone =
    workZoneNum != null
      ? workout.zones.find((z) => z.z === workZoneNum)
      : workout.zones[0];
  if (targetZone) {
    const mid = Math.round((targetZone.min_s_km + targetZone.max_s_km) / 2);
    return formatPaceSecPerKm(mid);
  }
  return 'Ritmo livre';
}

export function TodayWorkoutView({
  todayIso,
  workout,
  nextGoal,
  anamnesisPending = false,
  garminConnected = false,
}: {
  todayIso: string;
  workout: AthleteWorkoutView | null;
  nextGoal: AthleteGoalView | null;
  anamnesisPending?: boolean;
  garminConnected?: boolean;
}) {
  return (
    <div className="space-y-5">
      {anamnesisPending ? (
        <div className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-border bg-surface-muted/70 px-3.5 py-2.5 text-xs">
          <span className="text-foreground">
            Sua anamnese está pendente. Complete para seu treinador ajustar suas zonas.
          </span>
          <Link
            href="/perfil/anamnese"
            prefetch={true}
            className="shrink-0 font-semibold text-primary underline underline-offset-2"
          >
            Preencher
          </Link>
        </div>
      ) : null}

      <section className="flex items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-border bg-surface px-4 py-3 text-xs">
        <div className="flex items-center gap-2.5">
          <Watch className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <div>
            <p className="font-semibold text-foreground">Garmin Connect</p>
            <p className="text-muted-foreground">
              {garminConnected
                ? 'Sincronização automática ativa'
                : 'Conecte seu relógio para sincronizar treinos'}
            </p>
          </div>
        </div>
        {garminConnected ? (
          <div className="flex shrink-0 items-center gap-2">
            <span className="rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-bold text-accent-foreground">
              Conectado
            </span>
            <Link
              href="/perfil"
              prefetch={true}
              className="font-medium text-muted-foreground underline hover:text-foreground"
            >
              Gerenciar
            </Link>
          </div>
        ) : (
          <a
            href="/api/integrations/garmin/connect"
            className="inline-flex h-8 shrink-0 items-center rounded-[var(--radius-md)] bg-primary px-3 text-xs font-semibold text-primary-foreground hover:opacity-90"
          >
            Conectar Garmin
          </a>
        )}
      </section>

      {nextGoal ? (
        <section className="flex items-center justify-between rounded-[var(--radius-lg)] border border-border bg-surface px-4 py-3 text-sm">
          <div>
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Próxima prova</p>
            <p className="font-semibold">{nextGoal.name}</p>
          </div>
          <span className="rounded-full bg-accent px-3 py-1 tabular-nums text-xs font-bold text-accent-foreground">
            {nextGoal.countdownDays === 0
              ? 'É hoje'
              : `Faltam ${nextGoal.countdownDays} d`}
          </span>
        </section>
      ) : null}

      {!workout || workout.type === 'rest' ? (
        <section className="rounded-[var(--radius-lg)] border border-dashed border-border bg-surface p-6">
          <p className="tabular-nums text-xs text-muted-foreground">{formatIsoPtBr(todayIso)}</p>
          <h2 className="mt-1 text-lg font-bold">Dia de descanso</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Nenhum treino prescrito para hoje. Aproveite para recuperar ou confira sua planilha.
          </p>
          <Link
            href="/semana"
            prefetch={true}
            className="mt-4 inline-flex h-10 items-center rounded-[var(--radius-md)] border border-border px-4 text-sm font-semibold hover:bg-surface-muted"
          >
            Ver planilha
          </Link>
        </section>
      ) : (
        <article className="space-y-5 rounded-[var(--radius-lg)] border border-border bg-surface p-5">
          <header className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="tabular-nums text-xs text-muted-foreground">
                {formatIsoPtBr(workout.scheduledOn)}
              </p>
              <h2 className="mt-0.5 text-xl font-bold">{workout.title}</h2>
            </div>
            <span className="rounded-full border border-border px-2.5 py-0.5 text-xs font-semibold">
              {STATUS_LABELS[workout.status]}
            </span>
          </header>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-[var(--radius-md)] border border-border bg-background p-3.5">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Distância</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums">
                {(workout.plannedDistanceM / 1000).toFixed(1).replace('.', ',')} km
              </p>
            </div>
            <div className="rounded-[var(--radius-md)] border border-border bg-background p-3.5">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Ritmo alvo</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums">
                {resolveTargetPaceLabel(workout)}
              </p>
            </div>
          </div>

          <WorkoutStrip structure={workout.structure} paceZones={workout.zones} />

          <div className="space-y-2 border-t border-border pt-4">
            {workout.structure.steps.map((step, index) => {
              if (step.kind === 'repeat') {
                return (
                  <div
                    key={index}
                    className="rounded-[var(--radius-md)] border border-border bg-surface-muted/40 p-3"
                  >
                    <p className="text-xs font-bold uppercase tracking-wide text-foreground">
                      {STEP_KIND_LABELS.repeat} · {step.times}x
                    </p>
                    <div className="mt-2 space-y-1.5 border-l-2 border-border pl-3">
                      {step.steps.map((inner, innerIdx) => (
                        <div
                          key={innerIdx}
                          className={`flex items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-border border-l-4 bg-surface px-3 py-2 text-sm ${ZONE_BORDER_CLASS[getStepVisualZone(inner)] ?? 'border-l-primary'}`}
                        >
                          <span className="font-medium">
                            {STEP_KIND_LABELS[inner.kind]}
                            {inner.label ? ` — ${inner.label}` : ''}
                          </span>
                          <span className="shrink-0 tabular-nums text-xs text-muted-foreground">
                            {formatStepSummary(inner, workout.zones)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={index}
                  className={`flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-border border-l-4 bg-background px-3 py-2.5 text-sm ${ZONE_BORDER_CLASS[getStepVisualZone(step)] ?? 'border-l-primary'}`}
                >
                  <span className="font-medium">
                    {STEP_KIND_LABELS[step.kind]}
                    {step.label ? ` — ${step.label}` : ''}
                  </span>
                  <span className="shrink-0 tabular-nums text-xs text-muted-foreground">
                    {formatStepSummary(step, workout.zones)}
                  </span>
                </div>
              );
            })}
          </div>

          {workout.coachNotes ? (
            <p className="rounded-[var(--radius-md)] bg-surface-muted/60 p-3 text-xs text-foreground">
              <strong>Observação do treinador:</strong> {workout.coachNotes}
            </p>
          ) : null}

          <div className="space-y-2 pt-2">
            <Link
              href={`/registrar?workoutId=${workout.id}`}
              prefetch={true}
              className="inline-flex h-12 w-full items-center justify-center rounded-[var(--radius-md)] bg-accent px-5 text-sm font-bold text-accent-foreground shadow-xs transition-opacity hover:opacity-90"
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
