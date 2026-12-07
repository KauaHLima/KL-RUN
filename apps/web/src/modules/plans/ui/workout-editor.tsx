'use client';

import * as React from 'react';
import { formatWorkoutPreview } from '@/domain/workouts/preview';
import {
  workoutStructureV1Schema,
  type WorkoutLeafStep,
  type WorkoutTopLevelStep,
} from '@/domain/workouts/schema';
import { calculateWorkoutTotals } from '@/domain/workouts/totals';
import type { PaceZone } from '@/domain/zones/calculator';
import { Button } from '@/components/ui/button';
import { saveStructuredWorkoutAction } from '@/modules/plans/actions';
import type { WorkoutType } from '@/modules/plans/repository';

const INITIAL_STEPS: WorkoutTopLevelStep[] = [
  { kind: 'warmup', label: 'Aquecimento', distance_m: 2000, zone: 1 },
  {
    kind: 'repeat',
    times: 6,
    steps: [
      { kind: 'work', distance_m: 800, zone: 4 },
      { kind: 'recovery', duration_s: 120, zone: 1 },
    ],
  },
  { kind: 'cooldown', label: 'Desaquecimento', distance_m: 1000, zone: 1 },
];

export function WorkoutEditor({
  planId,
  defaultDate,
  paceZones,
}: {
  planId?: string;
  defaultDate: string;
  paceZones?: readonly PaceZone[];
}) {
  const [title, setTitle] = React.useState('Intervalado em Z4');
  const [scheduledOn, setScheduledOn] = React.useState(defaultDate);
  const [type, setType] = React.useState<WorkoutType>('interval');
  const [steps, setSteps] = React.useState<WorkoutTopLevelStep[]>(INITIAL_STEPS);
  const [saving, setSaving] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ type: 'ok' | 'error'; text: string } | null>(
    null,
  );

  const parsed = React.useMemo(
    () => workoutStructureV1Schema.safeParse({ version: 1, steps }),
    [steps],
  );

  const totals = React.useMemo(
    () => (parsed.success ? calculateWorkoutTotals(parsed.data, paceZones) : null),
    [parsed, paceZones],
  );

  const previewLines = React.useMemo(
    () => (parsed.success ? formatWorkoutPreview(parsed.data, paceZones) : []),
    [parsed, paceZones],
  );

  function moveStep(index: number, delta: -1 | 1) {
    setSteps((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const current = next[index];
      const swap = next[target];
      if (!current || !swap) return prev;
      next[index] = swap;
      next[target] = current;
      return next;
    });
  }

  function removeStep(index: number) {
    setSteps((prev) => prev.filter((_, idx) => idx !== index));
  }

  function addLeaf(kind: WorkoutLeafStep['kind']) {
    const newStep: WorkoutLeafStep =
      kind === 'recovery'
        ? { kind, duration_s: 90, zone: 1 }
        : { kind, distance_m: 1000, zone: kind === 'work' ? 3 : 1 };
    setSteps((prev) => [...prev, newStep]);
  }

  function addRepeat() {
    setSteps((prev) => [
      ...prev,
      {
        kind: 'repeat',
        times: 4,
        steps: [
          { kind: 'work', distance_m: 400, zone: 4 },
          { kind: 'recovery', duration_s: 90, zone: 1 },
        ],
      },
    ]);
  }

  function updateLeaf(index: number, patch: Partial<WorkoutLeafStep>) {
    setSteps((prev) =>
      prev.map((step, idx) => {
        if (idx !== index || step.kind === 'repeat') return step;
        return { ...step, ...patch };
      }),
    );
  }

  function updateRepeatTimes(index: number, times: number) {
    setSteps((prev) =>
      prev.map((step, idx) =>
        idx === index && step.kind === 'repeat' ? { ...step, times } : step,
      ),
    );
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    if (!parsed.success) {
      setFeedback({ type: 'error', text: 'Corrija os passos inválidos antes de salvar.' });
      return;
    }
    if (!planId) {
      setFeedback({ type: 'ok', text: 'Treino validado na prévia. Abra uma planilha para salvar.' });
      return;
    }
    setSaving(true);
    setFeedback(null);
    const res = await saveStructuredWorkoutAction({
      planId,
      scheduledOn,
      type,
      title,
      structure: parsed.data,
    });
    setSaving(false);
    if (!res.ok) {
      setFeedback({ type: 'error', text: res.message });
      return;
    }
    setFeedback({
      type: 'ok',
      text: res.data?.requiresRepublish
        ? 'Treino atualizado. A planilha voltou para rascunho — republique para avisar o atleta.'
        : 'Treino estruturado salvo na planilha.',
    });
  }

  return (
    <form onSubmit={handleSave} className="space-y-5 rounded-[var(--radius-lg)] border border-border bg-surface p-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="wo-title" className="block text-xs font-medium">Título do treino</label>
          <input
            id="wo-title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
          />
        </div>
        <div>
          <label htmlFor="wo-date" className="block text-xs font-medium">Data</label>
          <input
            id="wo-date"
            type="date"
            required
            value={scheduledOn}
            onChange={(e) => setScheduledOn(e.target.value)}
            className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
          />
        </div>
        <div>
          <label htmlFor="wo-type" className="block text-xs font-medium">Tipo</label>
          <select
            id="wo-type"
            value={type}
            onChange={(e) => setType(e.target.value as WorkoutType)}
            className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-2 text-sm"
          >
            <option value="easy">Rodagem</option>
            <option value="regenerative">Regenerativo</option>
            <option value="interval">Intervalado</option>
            <option value="tempo">Tempo run</option>
            <option value="fartlek">Fartlek</option>
            <option value="long">Longo</option>
            <option value="race">Prova</option>
          </select>
        </div>
      </div>

      <div className="space-y-2">
        {steps.map((step, index) => (
          <div key={index} className="rounded-[var(--radius-md)] border border-border bg-background p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-primary">
                {step.kind === 'repeat' ? `Repetição (${step.times}x)` : step.kind}
              </span>
              <div className="flex gap-1">
                <Button type="button" size="sm" variant="ghost" onClick={() => moveStep(index, -1)} disabled={index === 0}>
                  Subir
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => moveStep(index, 1)} disabled={index === steps.length - 1}>
                  Descer
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => removeStep(index)}>
                  Remover
                </Button>
              </div>
            </div>

            {step.kind === 'repeat' ? (
              <div className="mt-2 flex items-center gap-3 text-xs">
                <label className="flex items-center gap-2">
                  Repetições:
                  <input
                    type="number"
                    min={1}
                    value={step.times}
                    onChange={(e) => updateRepeatTimes(index, Number(e.target.value))}
                    className="h-8 w-20 rounded border border-border bg-surface px-2 tabular-nums"
                  />
                </label>
                <span className="text-muted-foreground">
                  {step.steps.length} passo(s) internos (1 nível de aninhamento)
                </span>
              </div>
            ) : (
              <div className="mt-2 grid gap-2 sm:grid-cols-3 text-xs">
                <label>
                  Zona (1–5)
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={step.zone}
                    onChange={(e) => updateLeaf(index, { zone: Number(e.target.value) })}
                    className="mt-0.5 h-8 w-full rounded border border-border bg-surface px-2 tabular-nums"
                  />
                </label>
                <label>
                  Distância (m)
                  <input
                    type="number"
                    min={0}
                    value={step.distance_m ?? ''}
                    onChange={(e) =>
                      updateLeaf(index, {
                        distance_m: e.target.value ? Number(e.target.value) : undefined,
                      })
                    }
                    className="mt-0.5 h-8 w-full rounded border border-border bg-surface px-2 tabular-nums"
                  />
                </label>
                <label>
                  Duração (s)
                  <input
                    type="number"
                    min={0}
                    value={step.duration_s ?? ''}
                    onChange={(e) =>
                      updateLeaf(index, {
                        duration_s: e.target.value ? Number(e.target.value) : undefined,
                      })
                    }
                    className="mt-0.5 h-8 w-full rounded border border-border bg-surface px-2 tabular-nums"
                  />
                </label>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-1.5">
        <Button type="button" size="sm" variant="outline" onClick={() => addLeaf('warmup')}>+ Aquecimento</Button>
        <Button type="button" size="sm" variant="outline" onClick={() => addLeaf('work')}>+ Trabalho</Button>
        <Button type="button" size="sm" variant="outline" onClick={() => addLeaf('recovery')}>+ Recuperação</Button>
        <Button type="button" size="sm" variant="outline" onClick={addRepeat}>+ Repetição</Button>
        <Button type="button" size="sm" variant="outline" onClick={() => addLeaf('cooldown')}>+ Desaquecimento</Button>
      </div>

      <section className="rounded-[var(--radius-md)] border border-border bg-surface-muted/40 p-4 text-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Prévia em texto e totais calculados
        </p>
        {totals ? (
          <>
            <p className="mt-1 tabular-nums font-semibold">
              Total: {(totals.plannedDistanceM / 1000).toFixed(2).replace('.', ',')} km •{' '}
              {Math.round(totals.plannedDurationS / 60)} min
            </p>
            <ul className="mt-2 list-disc pl-5 text-xs space-y-1 tabular-nums">
              {previewLines.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </>
        ) : (
          <p role="alert" className="mt-1 text-xs text-destructive">
            Estrutura incompleta: verifique zonas (1–5), repetições (&gt;= 1) e distância ou duração.
          </p>
        )}
      </section>

      {feedback ? (
        <p
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`text-sm ${feedback.type === 'error' ? 'text-destructive' : 'text-primary'}`}
        >
          {feedback.text}
        </p>
      ) : null}

      <Button type="submit" disabled={saving || !parsed.success}>
        {saving ? 'Salvando...' : 'Salvar treino'}
      </Button>
    </form>
  );
}
