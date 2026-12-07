'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import type { WorkoutStatus } from '@/domain/workouts/state-machine';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/state-panel';
import { readCurrentWeekOffline, saveCurrentWeekOffline } from '@/lib/offline-cache';

export interface ScheduleWorkoutItem {
  id: string;
  scheduledOn: string;
  title: string;
  type: string;
  status: WorkoutStatus;
  plannedDistanceM: number;
  plannedDurationS: number;
}

const STATUS_BADGE: Record<WorkoutStatus, { label: string; className: string }> = {
  planned: { label: 'Planejado', className: 'border-border text-foreground' },
  done: { label: 'Concluído', className: 'border-primary/40 bg-primary/10 text-primary' },
  partial: { label: 'Parcial', className: 'border-zone-3/40 text-zone-3' },
  skipped: { label: 'Pulado', className: 'border-destructive/40 text-destructive' },
};

export function WeekMonthSchedule({
  weekStartIso,
  initialWeekWorkouts,
  initialMonthWorkouts,
}: {
  weekStartIso: string;
  initialWeekWorkouts: ScheduleWorkoutItem[];
  initialMonthWorkouts: ScheduleWorkoutItem[];
}) {
  const [view, setView] = React.useState<'week' | 'month'>('week');
  const [isOffline, setIsOffline] = React.useState(false);

  React.useEffect(() => {
    const update = () => setIsOffline(!navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  // Persiste APENAS a semana atual no IndexedDB (nunca anamnese, feedback ou saúde)
  const weekQuery = useQuery({
    queryKey: ['athlete-week', weekStartIso],
    queryFn: async () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const cached = await readCurrentWeekOffline<ScheduleWorkoutItem[]>(weekStartIso);
        if (cached) {
          return { items: cached.items, updatedAtIso: cached.updatedAtIso, fromCache: true };
        }
      }
      const saved = await saveCurrentWeekOffline(weekStartIso, initialWeekWorkouts);
      return { items: saved.items, updatedAtIso: saved.updatedAtIso, fromCache: false };
    },
    initialData: {
      items: initialWeekWorkouts,
      updatedAtIso: '',
      fromCache: false,
    },
  });

  const activeList = view === 'week' ? weekQuery.data.items : initialMonthWorkouts;
  const updatedLabel = weekQuery.data.updatedAtIso
    ? new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(
        new Date(weekQuery.data.updatedAtIso),
      )
    : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5" role="group" aria-label="Alternar semana ou mês">
          <Button
            type="button"
            size="sm"
            variant={view === 'week' ? 'primary' : 'outline'}
            onClick={() => setView('week')}
          >
            Semana
          </Button>
          <Button
            type="button"
            size="sm"
            variant={view === 'month' ? 'primary' : 'outline'}
            onClick={() => setView('month')}
          >
            Mês
          </Button>
        </div>

        {isOffline || weekQuery.data.fromCache ? (
          <p role="status" className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground">
            Modo offline{updatedLabel ? ` • atualizado às ${updatedLabel}` : ''}
          </p>
        ) : updatedLabel ? (
          <p className="tabular-nums text-xs text-muted-foreground">
            Semana salva offline às {updatedLabel}
          </p>
        ) : null}
      </div>

      {activeList.length === 0 ? (
        <EmptyState
          title="Nenhum treino neste período"
          description="Os treinos publicados pelo seu treinador aparecerão aqui."
        />
      ) : (
        <ul className="space-y-2">
          {activeList.map((w) => {
            const badge = STATUS_BADGE[w.status];
            return (
              <li
                key={w.id}
                className="flex items-center justify-between rounded-[var(--radius-md)] border border-border bg-surface p-4"
              >
                <div>
                  <p className="tabular-nums text-xs text-muted-foreground">{w.scheduledOn}</p>
                  <p className="font-display text-sm font-bold">{w.title}</p>
                  <p className="tabular-nums text-xs text-muted-foreground">
                    {(w.plannedDistanceM / 1000).toFixed(1).replace('.', ',')} km •{' '}
                    {Math.round(w.plannedDurationS / 60)} min
                  </p>
                </div>
                <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}>
                  {badge.label}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
