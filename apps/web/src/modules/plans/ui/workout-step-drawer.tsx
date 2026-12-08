'use client';

import * as React from 'react';
import { X } from 'lucide-react';
import {
  resolveStepDurationType,
  resolveStepTargetType,
  resolveStepZone,
  type WorkoutDurationType,
  type WorkoutLeafStep,
  type WorkoutTargetType,
} from '@/domain/workouts/schema';
import { estimateLeafMetrics } from '@/domain/workouts/totals';
import type { PaceZone } from '@/domain/zones/calculator';
import { Button } from '@/components/ui/button';
import {
  formatDistanceHuman,
  formatDurationMmSs,
  formatZonePaceRange,
  STEP_KIND_LABELS,
} from '@/components/workouts/workout-strip';

const LEAF_KINDS: readonly WorkoutLeafStep['kind'][] = [
  'warmup',
  'work',
  'recovery',
  'cooldown',
];

export function WorkoutStepDrawer({
  step,
  paceZones,
  onClose,
  onApply,
}: {
  step: WorkoutLeafStep;
  paceZones?: readonly PaceZone[];
  onClose: () => void;
  onApply: (updated: WorkoutLeafStep) => void;
}) {
  const [kind, setKind] = React.useState<WorkoutLeafStep['kind']>(step.kind);
  const [notes, setNotes] = React.useState(step.label ?? '');

  const [durationType, setDurationType] = React.useState<WorkoutDurationType>(() =>
    resolveStepDurationType(step),
  );

  const initialDistM = step.distance_m ?? 1000;
  const initialUseKm = initialDistM >= 1000 && initialDistM % 100 === 0;
  const [distUnit, setDistUnit] = React.useState<'km' | 'm'>(initialUseKm ? 'km' : 'm');
  const [distValue, setDistValue] = React.useState<string>(() =>
    initialUseKm ? String(initialDistM / 1000) : String(initialDistM),
  );

  const initialSec = step.duration_s ?? 600;
  const [minutes, setMinutes] = React.useState<number>(Math.floor(initialSec / 60));
  const [seconds, setSeconds] = React.useState<number>(initialSec % 60);

  const [targetType, setTargetType] = React.useState<WorkoutTargetType>(() =>
    resolveStepTargetType(step),
  );
  const [zone, setZone] = React.useState<number>(() => resolveStepZone(step) ?? 2);

  const initialPace = step.target_pace_s_per_km ?? 300;
  const [paceMin, setPaceMin] = React.useState<number>(Math.floor(initialPace / 60));
  const [paceSec, setPaceSec] = React.useState<number>(initialPace % 60);

  const draftStep = React.useMemo((): WorkoutLeafStep => {
    const numericDist = Number(distValue.replace(',', '.'));
    const computedMeters =
      distUnit === 'km' ? Math.round(numericDist * 1000) : Math.round(numericDist);
    const safeDistanceM = Math.max(50, Number.isFinite(computedMeters) ? computedMeters : 1000);
    const safeDurationS = Math.max(10, Math.round(minutes) * 60 + Math.round(seconds));
    const safePace = Math.min(1200, Math.max(120, Math.round(paceMin) * 60 + Math.round(paceSec)));

    return {
      kind,
      label: notes.trim() ? notes.trim() : undefined,
      duration_type: durationType,
      distance_m: durationType === 'distance' ? safeDistanceM : undefined,
      duration_s: durationType === 'time' ? safeDurationS : undefined,
      target_type: targetType,
      zone: targetType === 'zone' ? zone : undefined,
      target_zone: targetType === 'zone' ? zone : undefined,
      target_pace_s_per_km: targetType === 'pace' ? safePace : undefined,
    };
  }, [kind, notes, durationType, distValue, distUnit, minutes, seconds, targetType, zone, paceMin, paceSec]);

  const liveEstimate = React.useMemo(
    () => estimateLeafMetrics(draftStep, paceZones),
    [draftStep, paceZones],
  );

  function handleApply() {
    onApply(draftStep);
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="step-drawer-title"
      className="fixed inset-0 z-50 flex items-end justify-end bg-black/50 md:items-stretch"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full flex-col overflow-y-auto rounded-t-[var(--radius-lg)] border-t border-border bg-surface p-5 shadow-xl md:h-full md:max-h-none md:max-w-md md:rounded-none md:border-t-0 md:border-l">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h3 id="step-drawer-title" className="text-base font-bold">
            Editar etapa
          </h3>
          <button
            type="button"
            aria-label="Fechar editor da etapa"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-muted-foreground hover:bg-surface-muted hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 flex-1 space-y-6">
          {/* Bloco 1: Informações sobre a etapa */}
          <fieldset className="space-y-3">
            <legend className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              1. Informações sobre a etapa
            </legend>
            <div>
              <label htmlFor="step-kind" className="block text-xs font-medium">
                Tipo de etapa
              </label>
              <select
                id="step-kind"
                value={kind}
                onChange={(e) => setKind(e.target.value as WorkoutLeafStep['kind'])}
                className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
              >
                {LEAF_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {STEP_KIND_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="step-notes" className="block text-xs font-medium">
                Notas opcionais
              </label>
              <input
                id="step-notes"
                type="text"
                maxLength={80}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex.: Trote solto, postura relaxada"
                className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
              />
            </div>
          </fieldset>

          {/* Bloco 2: Duração */}
          <fieldset className="space-y-3 border-t border-border pt-4">
            <legend className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              2. Duração
            </legend>
            <div className="grid grid-cols-3 gap-1 rounded-[var(--radius-md)] bg-surface-muted p-1">
              {(
                [
                  ['time', 'Tempo'],
                  ['distance', 'Distância'],
                  ['open', 'Livre (Lap)'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setDurationType(mode)}
                  className={`rounded-[var(--radius-sm)] py-1.5 text-xs font-semibold ${
                    durationType === mode
                      ? 'bg-surface text-foreground'
                      : 'text-muted-foreground'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {durationType === 'distance' ? (
              <div className="flex gap-2">
                <div className="flex-1">
                  <label htmlFor="step-dist-val" className="sr-only">
                    Valor da distância
                  </label>
                  <input
                    id="step-dist-val"
                    type="number"
                    step={distUnit === 'km' ? '0.1' : '50'}
                    min={distUnit === 'km' ? 0.1 : 50}
                    value={distValue}
                    onChange={(e) => setDistValue(e.target.value)}
                    className="h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm tabular-nums"
                  />
                </div>
                <select
                  aria-label="Unidade de distância"
                  value={distUnit}
                  onChange={(e) => {
                    const nextUnit = e.target.value as 'km' | 'm';
                    const curr = Number(distValue.replace(',', '.')) || 0;
                    if (nextUnit === 'm' && distUnit === 'km') {
                      setDistValue(String(Math.round(curr * 1000)));
                    } else if (nextUnit === 'km' && distUnit === 'm') {
                      setDistValue(String(Number((curr / 1000).toFixed(2))));
                    }
                    setDistUnit(nextUnit);
                  }}
                  className="h-10 w-24 rounded-[var(--radius-md)] border border-border bg-background px-2 text-sm"
                >
                  <option value="km">km</option>
                  <option value="m">m</option>
                </select>
              </div>
            ) : durationType === 'time' ? (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="step-min" className="block text-xs text-muted-foreground">
                    Minutos
                  </label>
                  <input
                    id="step-min"
                    type="number"
                    min={0}
                    max={300}
                    value={minutes}
                    onChange={(e) => setMinutes(Math.max(0, Number(e.target.value)))}
                    className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="step-sec" className="block text-xs text-muted-foreground">
                    Segundos
                  </label>
                  <input
                    id="step-sec"
                    type="number"
                    min={0}
                    max={59}
                    value={seconds}
                    onChange={(e) => setSeconds(Math.min(59, Math.max(0, Number(e.target.value))))}
                    className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm tabular-nums"
                  />
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                A etapa avança quando o atleta apertar o botão de volta (Lap) no relógio.
              </p>
            )}
          </fieldset>

          {/* Bloco 3: Meta de intensidade */}
          <fieldset className="space-y-3 border-t border-border pt-4">
            <legend className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              3. Meta de intensidade
            </legend>
            <div className="grid grid-cols-3 gap-1 rounded-[var(--radius-md)] bg-surface-muted p-1">
              {(
                [
                  ['none', 'Sem objetivo'],
                  ['zone', 'Zona (Z1–Z5)'],
                  ['pace', 'Ritmo (min/km)'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setTargetType(mode)}
                  className={`rounded-[var(--radius-sm)] py-1.5 text-xs font-semibold ${
                    targetType === mode
                      ? 'bg-surface text-foreground'
                      : 'text-muted-foreground'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {targetType === 'zone' ? (
              <div className="space-y-1.5">
                {[1, 2, 3, 4, 5].map((z) => (
                  <button
                    key={z}
                    type="button"
                    aria-pressed={zone === z}
                    onClick={() => setZone(z)}
                    className={`flex w-full items-center justify-between rounded-[var(--radius-md)] border px-3 py-2 text-left text-xs transition-colors ${
                      zone === z
                        ? 'border-primary bg-primary/10 font-semibold text-foreground'
                        : 'border-border bg-background text-muted-foreground hover:bg-surface-muted'
                    }`}
                  >
                    <span className="tabular-nums">{formatZonePaceRange(z, paceZones)}</span>
                    {zone === z ? <span className="text-primary">Selecionada</span> : null}
                  </button>
                ))}
              </div>
            ) : targetType === 'pace' ? (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="step-pace-min" className="block text-xs text-muted-foreground">
                    Minutos / km
                  </label>
                  <input
                    id="step-pace-min"
                    type="number"
                    min={2}
                    max={19}
                    value={paceMin}
                    onChange={(e) => setPaceMin(Math.min(19, Math.max(2, Number(e.target.value))))}
                    className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="step-pace-sec" className="block text-xs text-muted-foreground">
                    Segundos / km
                  </label>
                  <input
                    id="step-pace-sec"
                    type="number"
                    min={0}
                    max={59}
                    value={paceSec}
                    onChange={(e) => setPaceSec(Math.min(59, Math.max(0, Number(e.target.value))))}
                    className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm tabular-nums"
                  />
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Etapa livre sem meta de ritmo ou zona.
              </p>
            )}

            {liveEstimate.distanceIsEstimated && liveEstimate.distanceM > 0 ? (
              <div className="rounded-[var(--radius-md)] bg-accent px-3 py-2 tabular-nums text-xs font-semibold text-accent-foreground">
                Estimativa desta etapa: ~{formatDistanceHuman(liveEstimate.distanceM)}
              </div>
            ) : liveEstimate.durationIsEstimated && liveEstimate.durationS > 0 ? (
              <div className="rounded-[var(--radius-md)] bg-accent px-3 py-2 tabular-nums text-xs font-semibold text-accent-foreground">
                Estimativa desta etapa: ~{formatDurationMmSs(liveEstimate.durationS)}
              </div>
            ) : null}
          </fieldset>
        </div>

        <div className="mt-6 flex justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="button" onClick={handleApply}>
            Aplicar etapa
          </Button>
        </div>
      </div>
    </div>
  );
}
