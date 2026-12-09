'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowUp, Minus, Plus, Repeat, Trash2 } from 'lucide-react';
import {
  workoutStructureV1Schema,
  type WorkoutLeafStep,
  type WorkoutTopLevelStep,
} from '@/domain/workouts/schema';
import type { PaceZone } from '@/domain/zones/calculator';
import { Button } from '@/components/ui/button';
import {
  formatStepSummary,
  getStepVisualZone,
  STEP_KIND_LABELS,
  WorkoutStrip,
  ZONE_BORDER_CLASS,
} from '@/components/workouts/workout-strip';
import { saveStructuredWorkoutAction } from '@/modules/plans/actions';
import type { WorkoutRecord, WorkoutType } from '@/modules/plans/repository';
import { WorkoutStepDrawer } from '@/modules/plans/ui/workout-step-drawer';

function createStepId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `step-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function ensureStepIds(list: readonly WorkoutTopLevelStep[]): WorkoutTopLevelStep[] {
  return list.map((step) => {
    if (step.kind === 'repeat') {
      return {
        ...step,
        id: step.id ?? createStepId(),
        steps: step.steps.map((inner) => ({
          ...inner,
          id: inner.id ?? createStepId(),
        })),
      };
    }
    return { ...step, id: step.id ?? createStepId() };
  });
}

interface EditingTarget {
  topIndex: number;
  innerIndex?: number;
}

const PRESETS: Record<
  'continuous' | 'interval' | 'fartlek' | 'tempo' | 'blank',
  { label: string; title: string; type: WorkoutType; steps: WorkoutTopLevelStep[] }
> = {
  continuous: {
    label: 'Rodagem contínua',
    title: 'Rodagem leve em Z2',
    type: 'easy',
    steps: [
      { kind: 'warmup', label: 'Trote inicial', duration_type: 'distance', distance_m: 1500, target_type: 'zone', target_zone: 1, zone: 1 },
      { kind: 'work', label: 'Rodagem constante', duration_type: 'distance', distance_m: 7000, target_type: 'zone', target_zone: 2, zone: 2 },
      { kind: 'cooldown', label: 'Soltura final', duration_type: 'distance', distance_m: 1000, target_type: 'zone', target_zone: 1, zone: 1 },
    ],
  },
  interval: {
    label: 'Intervalado (tiros)',
    title: 'Intervalado em Z4',
    type: 'interval',
    steps: [
      { kind: 'warmup', label: 'Aquecimento', duration_type: 'distance', distance_m: 2000, target_type: 'zone', target_zone: 1, zone: 1 },
      {
        kind: 'repeat',
        times: 6,
        steps: [
          { kind: 'work', duration_type: 'distance', distance_m: 1000, target_type: 'zone', target_zone: 4, zone: 4 },
          { kind: 'recovery', duration_type: 'time', duration_s: 120, target_type: 'zone', target_zone: 1, zone: 1 },
        ],
      },
      { kind: 'cooldown', label: 'Desaquecimento', duration_type: 'distance', distance_m: 1000, target_type: 'zone', target_zone: 1, zone: 1 },
    ],
  },
  fartlek: {
    label: 'Fartlek',
    title: 'Fartlek 10x (2 min forte / 1 min leve)',
    type: 'fartlek',
    steps: [
      { kind: 'warmup', duration_type: 'time', duration_s: 600, target_type: 'zone', target_zone: 1, zone: 1 },
      {
        kind: 'repeat',
        times: 10,
        steps: [
          { kind: 'work', duration_type: 'time', duration_s: 120, target_type: 'zone', target_zone: 4, zone: 4 },
          { kind: 'recovery', duration_type: 'time', duration_s: 60, target_type: 'zone', target_zone: 2, zone: 2 },
        ],
      },
      { kind: 'cooldown', duration_type: 'time', duration_s: 600, target_type: 'zone', target_zone: 1, zone: 1 },
    ],
  },
  tempo: {
    label: 'Tempo Run',
    title: 'Tempo Run — 40 min em ritmo alvo',
    type: 'tempo',
    steps: [
      { kind: 'warmup', duration_type: 'time', duration_s: 600, target_type: 'zone', target_zone: 1, zone: 1 },
      { kind: 'work', label: 'Ritmo sustentado', duration_type: 'time', duration_s: 2400, target_type: 'pace', target_pace_s_per_km: 300 },
      { kind: 'cooldown', duration_type: 'time', duration_s: 600, target_type: 'zone', target_zone: 1, zone: 1 },
    ],
  },
  blank: {
    label: 'Em branco',
    title: 'Novo treino',
    type: 'easy',
    steps: [{ kind: 'work', duration_type: 'distance', distance_m: 5000, target_type: 'none' }],
  },
};

function presetForWorkoutType(type: WorkoutType): keyof typeof PRESETS {
  if (type === 'interval') return 'interval';
  if (type === 'fartlek') return 'fartlek';
  if (type === 'tempo') return 'tempo';
  return 'continuous';
}

export function WorkoutEditor({
  planId,
  defaultDate,
  paceZones,
  initialWorkout = null,
}: {
  planId?: string;
  defaultDate: string;
  paceZones?: readonly PaceZone[];
  initialWorkout?: WorkoutRecord | null;
}) {
  const router = useRouter();
  const [workoutId, setWorkoutId] = React.useState<string | undefined>(initialWorkout?.id);
  const [title, setTitle] = React.useState(initialWorkout?.title ?? PRESETS.interval.title);
  const [scheduledOn, setScheduledOn] = React.useState(
    initialWorkout?.scheduledOn ?? defaultDate,
  );
  const [type, setType] = React.useState<WorkoutType>(
    initialWorkout?.type ?? PRESETS.interval.type,
  );
  const [steps, setSteps] = React.useState<WorkoutTopLevelStep[]>(() =>
    ensureStepIds(initialWorkout?.structure.steps ?? PRESETS.interval.steps),
  );
  const [hasEditedSteps, setHasEditedSteps] = React.useState(Boolean(initialWorkout));
  const [pendingTypePreset, setPendingTypePreset] = React.useState<keyof typeof PRESETS | null>(
    null,
  );
  const [editing, setEditing] = React.useState<EditingTarget | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ type: 'ok' | 'error'; text: string } | null>(
    null,
  );

  const parsed = React.useMemo(
    () => workoutStructureV1Schema.safeParse({ version: 1, steps }),
    [steps],
  );

  const editingStep = React.useMemo((): WorkoutLeafStep | null => {
    if (!editing) return null;
    const top = steps[editing.topIndex];
    if (!top) return null;
    if (top.kind === 'repeat') {
      if (editing.innerIndex === undefined) return null;
      return top.steps[editing.innerIndex] ?? null;
    }
    return top;
  }, [editing, steps]);

  function applyPreset(key: keyof typeof PRESETS) {
    const preset = PRESETS[key];
    setTitle(preset.title);
    setType(preset.type);
    setSteps(ensureStepIds(preset.steps));
    setHasEditedSteps(false);
    setPendingTypePreset(null);
    setEditing(null);
    setFeedback(null);
  }

  function handleWorkoutTypeChange(nextType: WorkoutType) {
    setType(nextType);
    const suggested = presetForWorkoutType(nextType);
    if (!hasEditedSteps) {
      const preset = PRESETS[suggested];
      setTitle(preset.title);
      setSteps(ensureStepIds(preset.steps));
      setPendingTypePreset(null);
    } else {
      setPendingTypePreset(suggested);
    }
  }

  function moveStep(index: number, delta: -1 | 1) {
    setHasEditedSteps(true);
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
    setHasEditedSteps(true);
    setSteps((prev) => (prev.length <= 1 ? prev : prev.filter((_, idx) => idx !== index)));
  }

  function addLeaf() {
    setHasEditedSteps(true);
    const nextIdx = steps.length;
    let newStep: WorkoutLeafStep;
    if (type === 'fartlek') {
      newStep = { id: createStepId(), kind: 'work', duration_type: 'time', duration_s: 120, target_type: 'zone', target_zone: 4, zone: 4 };
    } else if (type === 'tempo') {
      newStep = { id: createStepId(), kind: 'work', duration_type: 'time', duration_s: 1800, target_type: 'pace', target_pace_s_per_km: 300 };
    } else {
      newStep = { id: createStepId(), kind: 'work', duration_type: 'distance', distance_m: 1000, target_type: 'zone', target_zone: 3, zone: 3 };
    }
    setSteps((prev) => [...prev, newStep]);
    setEditing({ topIndex: nextIdx });
  }

  function addRepeat() {
    setHasEditedSteps(true);
    const repeatBlock: WorkoutTopLevelStep =
      type === 'fartlek'
        ? {
            id: createStepId(),
            kind: 'repeat',
            times: 6,
            steps: [
              { id: createStepId(), kind: 'work', duration_type: 'time', duration_s: 120, target_type: 'zone', target_zone: 4, zone: 4 },
              { id: createStepId(), kind: 'recovery', duration_type: 'time', duration_s: 60, target_type: 'zone', target_zone: 2, zone: 2 },
            ],
          }
        : {
            id: createStepId(),
            kind: 'repeat',
            times: 4,
            steps: [
              { id: createStepId(), kind: 'work', duration_type: 'distance', distance_m: 400, target_type: 'zone', target_zone: 4, zone: 4 },
              { id: createStepId(), kind: 'recovery', duration_type: 'time', duration_s: 90, target_type: 'zone', target_zone: 1, zone: 1 },
            ],
          };
    setSteps((prev) => [...prev, repeatBlock]);
  }

  function updateRepeatTimes(index: number, delta: -1 | 1) {
    setHasEditedSteps(true);
    setSteps((prev) =>
      prev.map((step, idx) =>
        idx === index && step.kind === 'repeat'
          ? { ...step, times: Math.max(1, Math.min(30, step.times + delta)) }
          : step,
      ),
    );
  }

  function applyEditedStep(updated: WorkoutLeafStep) {
    if (!editing) return;
    setHasEditedSteps(true);
    setSteps((prev) =>
      prev.map((step, idx) => {
        if (idx !== editing.topIndex) return step;
        if (step.kind === 'repeat' && editing.innerIndex !== undefined) {
          return {
            ...step,
            steps: step.steps.map((inner, innerIdx) =>
              innerIdx === editing.innerIndex ? updated : inner,
            ),
          };
        }
        return updated;
      }),
    );
  }

  async function handleSave() {
    if (title.trim().length < 2) {
      setFeedback({ type: 'error', text: 'Informe um título com pelo menos 2 caracteres.' });
      return;
    }
    if (!parsed.success) {
      setFeedback({ type: 'error', text: 'Corrija as etapas inválidas antes de salvar.' });
      return;
    }
    if (!planId) {
      setFeedback({ type: 'ok', text: 'Treino validado na prévia. Abra uma planilha para salvar.' });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const normalizedSteps = ensureStepIds(parsed.data.steps);
      const res = await saveStructuredWorkoutAction({
        id: workoutId,
        planId,
        scheduledOn,
        type,
        title: title.trim(),
        structure: { ...parsed.data, steps: normalizedSteps },
      });
      setSaving(false);
      if (!res.ok) {
        setFeedback({ type: 'error', text: res.message });
        return;
      }
      if (res.data?.workoutId) {
        setWorkoutId(res.data.workoutId);
      }
      setSteps(normalizedSteps);
      setFeedback({
        type: 'ok',
        text: res.data?.requiresRepublish
          ? 'Treino salvo. A planilha voltou para rascunho — clique em Publicar planilha para avisar o atleta.'
          : 'Treino salvo na planilha.',
      });
      router.refresh();
    } catch {
      setSaving(false);
      setFeedback({
        type: 'error',
        text: 'Erro de conexão ao salvar o treino. Suas etapas foram mantidas — tente novamente.',
      });
    }
  }

  return (
    <div className="space-y-5 rounded-[var(--radius-lg)] border border-border bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Atalhos rápidos
        </p>
        <div className="flex flex-wrap gap-1.5">
          {(['continuous', 'interval', 'fartlek', 'tempo', 'blank'] as const).map((key) => (
            <Button
              key={key}
              type="button"
              size="sm"
              variant="outline"
              onClick={() => applyPreset(key)}
            >
              {PRESETS[key].label}
            </Button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="wo-title" className="block text-xs font-medium">
            Título do treino
          </label>
          <input
            id="wo-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
          />
        </div>
        <div>
          <label htmlFor="wo-date" className="block text-xs font-medium">
            Data
          </label>
          <input
            id="wo-date"
            type="date"
            value={scheduledOn}
            onChange={(e) => setScheduledOn(e.target.value)}
            className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
          />
        </div>
        <div>
          <label htmlFor="wo-type" className="block text-xs font-medium">
            Tipo
          </label>
          <select
            id="wo-type"
            value={type}
            onChange={(e) => handleWorkoutTypeChange(e.target.value as WorkoutType)}
            className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-2 text-sm"
          >
            <option value="easy">Rodagem</option>
            <option value="regenerative">Regenerativo</option>
            <option value="interval">Intervalado</option>
            <option value="tempo">Tempo Run / Ritmo</option>
            <option value="fartlek">Fartlek</option>
            <option value="long">Longo</option>
            <option value="race">Prova</option>
          </select>
        </div>
      </div>

      {pendingTypePreset ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-border bg-surface-muted/60 px-3 py-2 text-xs">
          <span>
            Deseja aplicar a estrutura sugerida de{' '}
            <strong>{PRESETS[pendingTypePreset].label}</strong>? (Suas etapas atuais serão substituídas.)
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setPendingTypePreset(null)}
            >
              Manter atual
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => applyPreset(pendingTypePreset)}
            >
              Aplicar modelo
            </Button>
          </div>
        </div>
      ) : null}

      {parsed.success ? (
        <WorkoutStrip structure={parsed.data} paceZones={paceZones} />
      ) : (
        <p role="alert" className="text-xs text-destructive">
          Estrutura incompleta: verifique etapas e metas de intensidade.
        </p>
      )}

      <div className="space-y-2">
        {steps.map((step, index) => {
          if (step.kind === 'repeat') {
            return (
              <div
                key={step.id ?? index}
                className="rounded-[var(--radius-md)] border border-border bg-surface-muted/40 p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Repeat className="h-4 w-4 text-primary" aria-hidden="true" />
                    <span className="text-xs font-bold uppercase tracking-wide text-foreground">
                      {STEP_KIND_LABELS.repeat}
                    </span>
                    <div className="inline-flex items-center rounded-[var(--radius-sm)] border border-border bg-surface">
                      <button
                        type="button"
                        aria-label="Diminuir repetições"
                        onClick={() => updateRepeatTimes(index, -1)}
                        className="inline-flex h-7 w-7 items-center justify-center hover:bg-surface-muted"
                      >
                        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <span className="px-2.5 tabular-nums text-xs font-bold">{step.times}x</span>
                      <button
                        type="button"
                        aria-label="Aumentar repetições"
                        onClick={() => updateRepeatTimes(index, 1)}
                        className="inline-flex h-7 w-7 items-center justify-center hover:bg-surface-muted"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Mover bloco para cima"
                      disabled={index === 0}
                      onClick={() => moveStep(index, -1)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded text-muted-foreground hover:bg-surface disabled:opacity-40"
                    >
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label="Mover bloco para baixo"
                      disabled={index === steps.length - 1}
                      onClick={() => moveStep(index, 1)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded text-muted-foreground hover:bg-surface disabled:opacity-40"
                    >
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label="Remover bloco de repetição"
                      disabled={steps.length <= 1}
                      onClick={() => removeStep(index)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded text-muted-foreground hover:bg-surface hover:text-destructive disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="mt-2.5 space-y-1.5 border-l-2 border-border pl-3">
                  {step.steps.map((inner, innerIdx) => {
                    const visualZone = getStepVisualZone(inner);
                    return (
                      <button
                        key={inner.id ?? innerIdx}
                        type="button"
                        onClick={() => setEditing({ topIndex: index, innerIndex: innerIdx })}
                        className={`flex w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-border border-l-4 bg-surface px-3 py-2 text-left transition-colors hover:bg-surface-muted/60 ${ZONE_BORDER_CLASS[visualZone] ?? 'border-l-primary'}`}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-foreground">
                            {STEP_KIND_LABELS[inner.kind]}
                          </p>
                          {inner.label ? (
                            <p className="truncate text-xs text-muted-foreground">{inner.label}</p>
                          ) : null}
                        </div>
                        <span className="shrink-0 tabular-nums text-xs font-medium text-muted-foreground">
                          {formatStepSummary(inner, paceZones)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          }

          const visualZone = getStepVisualZone(step);
          return (
            <div
              key={step.id ?? index}
              className={`flex items-center gap-2 rounded-[var(--radius-md)] border border-border border-l-4 bg-background pr-2 ${ZONE_BORDER_CLASS[visualZone] ?? 'border-l-primary'}`}
            >
              <button
                type="button"
                onClick={() => setEditing({ topIndex: index })}
                className="flex flex-1 items-center justify-between gap-2 px-3 py-2.5 text-left transition-colors hover:bg-surface-muted/50"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">
                    {STEP_KIND_LABELS[step.kind]}
                  </p>
                  {step.label ? (
                    <p className="truncate text-xs text-muted-foreground">{step.label}</p>
                  ) : null}
                </div>
                <span className="shrink-0 tabular-nums text-xs font-medium text-muted-foreground">
                  {formatStepSummary(step, paceZones)}
                </span>
              </button>
              <div className="flex shrink-0 items-center gap-0.5">
                <button
                  type="button"
                  aria-label="Mover etapa para cima"
                  disabled={index === 0}
                  onClick={() => moveStep(index, -1)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded text-muted-foreground hover:bg-surface-muted disabled:opacity-40"
                >
                  <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Mover etapa para baixo"
                  disabled={index === steps.length - 1}
                  onClick={() => moveStep(index, 1)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded text-muted-foreground hover:bg-surface-muted disabled:opacity-40"
                >
                  <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Remover etapa"
                  disabled={steps.length <= 1}
                  onClick={() => removeStep(index)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded text-muted-foreground hover:bg-surface-muted hover:text-destructive disabled:opacity-40"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {feedback ? (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`rounded-[var(--radius-md)] border px-3.5 py-2.5 text-sm ${
            feedback.type === 'error'
              ? 'border-destructive/40 bg-destructive/10 text-destructive'
              : 'border-primary/40 bg-primary/10 text-foreground'
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      <footer className="sticky bottom-0 z-10 -mx-5 -mb-5 flex flex-wrap items-center justify-between gap-2 rounded-b-[var(--radius-lg)] border-t border-border bg-surface/95 px-5 py-3 backdrop-blur">
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" onClick={addLeaf} className="gap-1">
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Adicionar etapa</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant={type === 'interval' ? 'accent' : 'outline'}
            onClick={addRepeat}
            className="gap-1"
          >
            <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Adicionar repetição</span>
          </Button>
        </div>
        <Button type="button" onClick={handleSave} disabled={saving || !parsed.success}>
          {saving ? 'Salvando...' : 'Salvar treino'}
        </Button>
      </footer>

      {editing && editingStep ? (
        <WorkoutStepDrawer
          key={`${editing.topIndex}-${editing.innerIndex ?? 'top'}`}
          step={editingStep}
          paceZones={paceZones}
          onClose={() => setEditing(null)}
          onApply={applyEditedStep}
        />
      ) : null}
    </div>
  );
}
