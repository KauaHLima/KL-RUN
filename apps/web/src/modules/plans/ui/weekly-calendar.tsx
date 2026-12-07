'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/state-panel';
import { publishTrainingPlanAction } from '@/modules/plans/actions';
import type { PlanRecord, WorkoutRecord } from '@/modules/plans/repository';

const STATUS_LABELS: Record<WorkoutRecord['status'], string> = {
  planned: 'Planejado',
  done: 'Concluído',
  partial: 'Parcial',
  skipped: 'Pulado',
};

export function WeeklyCalendar({
  plan,
  workouts,
}: {
  plan: PlanRecord;
  workouts: WorkoutRecord[];
}) {
  const [publishing, setPublishing] = React.useState(false);
  const [message, setMessage] = React.useState<{ type: 'ok' | 'error'; text: string } | null>(
    null,
  );

  async function handlePublish() {
    setPublishing(true);
    setMessage(null);
    const res = await publishTrainingPlanAction({ planId: plan.id });
    setPublishing(false);
    if (!res.ok) {
      setMessage({ type: 'error', text: res.message });
      return;
    }
    setMessage({
      type: 'ok',
      text: 'Planilha publicada e zonas congeladas por data de treino (RN-02).',
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-border bg-surface p-4">
        <div>
          <p className="text-xs text-muted-foreground tabular-nums">
            {plan.startsOn} até {plan.endsOn} • Status: <strong>{plan.status}</strong>
          </p>
        </div>
        {!plan.isTemplate ? (
          <Button type="button" variant="accent" size="sm" disabled={publishing} onClick={handlePublish}>
            {publishing
              ? 'Publicando...'
              : plan.status === 'published'
                ? 'Republicar planilha'
                : 'Publicar planilha'}
          </Button>
        ) : null}
      </div>

      {message ? (
        <p
          role={message.type === 'error' ? 'alert' : 'status'}
          className={`text-sm ${message.type === 'error' ? 'text-destructive' : 'text-primary'}`}
        >
          {message.text}
        </p>
      ) : null}

      {workouts.length === 0 ? (
        <EmptyState
          title="Nenhum treino adicionado"
          description="Use o editor abaixo para adicionar os treinos da semana."
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-7">
          {workouts.map((w) => (
            <article
              key={w.id}
              className="rounded-[var(--radius-md)] border border-border bg-surface p-3 text-xs"
            >
              <p className="tabular-nums font-semibold text-muted-foreground">{w.scheduledOn}</p>
              <h3 className="mt-1 font-display text-sm font-bold text-foreground">{w.title}</h3>
              <p className="mt-1 tabular-nums text-muted-foreground">
                {(w.plannedDistanceM / 1000).toFixed(1).replace('.', ',')} km •{' '}
                {Math.round(w.plannedDurationS / 60)} min
              </p>
              <span className="mt-2 inline-block rounded-full border border-border px-2 py-0.5 text-[11px] font-medium">
                {STATUS_LABELS[w.status]}
              </span>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
