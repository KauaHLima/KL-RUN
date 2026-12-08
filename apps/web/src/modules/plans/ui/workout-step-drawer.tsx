'use client';

import * as React from 'react';
import { Plus, X } from 'lucide-react';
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
  'work',
  'warmup',
  'recovery',
  'cooldown',
];

const NO_SPIN_CLASS =
  '[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none';

function parseOptionalInt(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? Math.floor(n) : null;
}

function parseOptionalDecimal(raw: string): number | null {
  const trimmed = raw.trim().replace(',', '.');
  if (trimmed === '' || trimmed === '.') return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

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
  // Estado local isolado — inicializado apenas na abertura da etapa, nunca sobrescrito por useEffect
  const [kind, setKind] = React.useState<WorkoutLeafStep['kind']>(step.kind);
  const [notes, setNotes] = React.useState<string>(step.label ?? '');
  const [showNotes, setShowNotes] = React.useState<boolean>(Boolean(step.label));

  const [durationType, setDurationType] = React.useState<WorkoutDurationType>(() =>
    resolveStepDurationType(step),
  );

  const initialDistM = step.distance_m ?? 1000;
  const initialUseKm = initialDistM >= 1000 && initialDistM % 100 === 0;
  const [distUnit, setDistUnit] = React.useState<'km' | 'm'>(initialUseKm ? 'km' : 'm');
  const [distText, setDistText] = React.useState<string>(() =>
    initialUseKm ? String(initialDistM / 1000).replace('.', ',') : String(initialDistM),
  );

  const initialSec = step.duration_s ?? 600;
  const [minText, setMinText] = React.useState<string>(() => String(Math.floor(initialSec / 60)));
  const [secText, setSecText] = React.useState<string>(() =>
    String(initialSec % 60).padStart(2, '0'),
  );

  const [targetType, setTargetType] = React.useState<WorkoutTargetType>(() =>
    resolveStepTargetType(step),
  );
  const [zone, setZone] = React.useState<number>(() => resolveStepZone(step) ?? 2);

  const initialPace = step.target_pace_s_per_km ?? 300;
  const [paceMinText, setPaceMinText] = React.useState<string>(() =>
    String(Math.floor(initialPace / 60)),
  );
  const [paceSecText, setPaceSecText] = React.useState<string>(() =>
    String(initialPace % 60).padStart(2, '0'),
  );

  const [validationError, setValidationError] = React.useState<string | null>(null);

  // Calcula rascunho somente leitura para prévia em tempo real (sem jamais alterar os inputs ativos)
  const previewStep = React.useMemo((): WorkoutLeafStep | null => {
    let distance_m: number | undefined;
    let duration_s: number | undefined;

    if (durationType === 'distance') {
      const val = parseOptionalDecimal(distText);
      if (val === null || val <= 0) return null;
      distance_m = distUnit === 'km' ? Math.round(val * 1000) : Math.round(val);
      if (distance_m <= 0) return null;
    } else if (durationType === 'time') {
      const m = parseOptionalInt(minText) ?? 0;
      const s = parseOptionalInt(secText) ?? 0;
      duration_s = m * 60 + Math.min(59, s);
      if (duration_s <= 0) return null;
    }

    let target_pace_s_per_km: number | undefined;
    if (targetType === 'pace') {
      const pm = parseOptionalInt(paceMinText);
      const ps = parseOptionalInt(paceSecText) ?? 0;
      if (pm === null) return null;
      const totalPace = pm * 60 + Math.min(59, ps);
      if (totalPace < 120 || totalPace > 1200) return null;
      target_pace_s_per_km = totalPace;
    }

    return {
      kind,
      label: notes.trim() ? notes.trim() : undefined,
      duration_type: durationType,
      distance_m,
      duration_s,
      target_type: targetType,
      zone: targetType === 'zone' ? zone : undefined,
      target_zone: targetType === 'zone' ? zone : undefined,
      target_pace_s_per_km,
    };
  }, [
    kind,
    notes,
    durationType,
    distText,
    distUnit,
    minText,
    secText,
    targetType,
    zone,
    paceMinText,
    paceSecText,
  ]);

  const liveEstimate = React.useMemo(
    () => (previewStep ? estimateLeafMetrics(previewStep, paceZones) : null),
    [previewStep, paceZones],
  );

  function handleApply() {
    setValidationError(null);

    if (durationType === 'distance') {
      const val = parseOptionalDecimal(distText);
      if (val === null || val <= 0) {
        setValidationError('Informe uma distância válida maior que zero.');
        return;
      }
    } else if (durationType === 'time') {
      const m = parseOptionalInt(minText) ?? 0;
      const s = parseOptionalInt(secText) ?? 0;
      if (m * 60 + s <= 0) {
        setValidationError('Informe um tempo maior que zero (minutos ou segundos).');
        return;
      }
    }

    if (targetType === 'pace') {
      const pm = parseOptionalInt(paceMinText);
      const ps = parseOptionalInt(paceSecText) ?? 0;
      if (pm === null) {
        setValidationError('Informe o ritmo alvo em min/km (ex.: 5:00).');
        return;
      }
      const totalPace = pm * 60 + Math.min(59, ps);
      if (totalPace < 120 || totalPace > 1200) {
        setValidationError('O ritmo alvo deve ficar entre 02:00/km e 20:00/km.');
        return;
      }
    }

    if (!previewStep) {
      setValidationError('Verifique os valores informados nesta etapa.');
      return;
    }

    onApply(previewStep);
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
          <section className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Informações sobre a etapa
            </h4>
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

            {!showNotes ? (
              <button
                type="button"
                onClick={() => setShowNotes(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Adicionar notas</span>
              </button>
            ) : (
              <div>
                <label htmlFor="step-notes" className="block text-xs font-medium">
                  Notas da etapa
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
            )}
          </section>

          {/* Bloco 2: Duração (em cascata) */}
          <section className="space-y-3 border-t border-border pt-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Duração
            </h4>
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
                  onClick={() => {
                    setDurationType(mode);
                    setValidationError(null);
                  }}
                  className={`rounded-[var(--radius-sm)] py-1.5 text-xs font-semibold transition-colors ${
                    durationType === mode
                      ? 'bg-surface text-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {durationType === 'time' ? (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="step-min" className="block text-xs text-muted-foreground">
                    Minutos
                  </label>
                  <input
                    id="step-min"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="40"
                    value={minText}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '').slice(0, 3);
                      setMinText(digits);
                    }}
                    onBlur={() => {
                      const val = parseOptionalInt(minText);
                      if (val !== null) setMinText(String(Math.min(300, val)));
                    }}
                    className={`mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm tabular-nums ${NO_SPIN_CLASS}`}
                  />
                </div>
                <div>
                  <label htmlFor="step-sec" className="block text-xs text-muted-foreground">
                    Segundos
                  </label>
                  <input
                    id="step-sec"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="00"
                    value={secText}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '').slice(0, 2);
                      setSecText(digits);
                    }}
                    onBlur={() => {
                      const val = parseOptionalInt(secText);
                      if (val !== null) {
                        setSecText(String(Math.min(59, val)).padStart(2, '0'));
                      }
                    }}
                    className={`mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm tabular-nums ${NO_SPIN_CLASS}`}
                  />
                </div>
              </div>
            ) : durationType === 'distance' ? (
              <div className="flex gap-2">
                <div className="flex-1">
                  <label htmlFor="step-dist-val" className="block text-xs text-muted-foreground">
                    Distância
                  </label>
                  <input
                    id="step-dist-val"
                    type="text"
                    inputMode={distUnit === 'km' ? 'decimal' : 'numeric'}
                    autoComplete="off"
                    placeholder={distUnit === 'km' ? '10,0' : '800'}
                    value={distText}
                    onChange={(e) => {
                      const cleaned =
                        distUnit === 'km'
                          ? e.target.value.replace(/[^0-9.,]/g, '')
                          : e.target.value.replace(/\D/g, '');
                      setDistText(cleaned);
                    }}
                    onBlur={() => {
                      const val = parseOptionalDecimal(distText);
                      if (val !== null && val > 0) {
                        setDistText(
                          distUnit === 'km'
                            ? String(Number(val.toFixed(2))).replace('.', ',')
                            : String(Math.round(val)),
                        );
                      }
                    }}
                    className={`mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm tabular-nums ${NO_SPIN_CLASS}`}
                  />
                </div>
                <div className="w-24">
                  <label htmlFor="step-dist-unit" className="block text-xs text-muted-foreground">
                    Unidade
                  </label>
                  <select
                    id="step-dist-unit"
                    value={distUnit}
                    onChange={(e) => {
                      const nextUnit = e.target.value as 'km' | 'm';
                      const curr = parseOptionalDecimal(distText);
                      if (curr !== null && curr > 0) {
                        if (nextUnit === 'm' && distUnit === 'km') {
                          setDistText(String(Math.round(curr * 1000)));
                        } else if (nextUnit === 'km' && distUnit === 'm') {
                          setDistText(String(Number((curr / 1000).toFixed(2))).replace('.', ','));
                        }
                      }
                      setDistUnit(nextUnit);
                    }}
                    className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-2 text-sm"
                  >
                    <option value="km">km</option>
                    <option value="m">m</option>
                  </select>
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                A etapa avança quando o atleta apertar o botão de volta (Lap) no relógio.
              </p>
            )}
          </section>

          {/* Bloco 3: Meta de intensidade (em cascata) */}
          <section className="space-y-3 border-t border-border pt-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Meta de intensidade
            </h4>
            <div className="grid grid-cols-3 gap-1 rounded-[var(--radius-md)] bg-surface-muted p-1">
              {(
                [
                  ['none', 'Sem objetivo'],
                  ['pace', 'Ritmo'],
                  ['zone', 'Zona'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setTargetType(mode);
                    setValidationError(null);
                  }}
                  className={`rounded-[var(--radius-sm)] py-1.5 text-xs font-semibold transition-colors ${
                    targetType === mode
                      ? 'bg-surface text-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {targetType === 'pace' ? (
              <div className="space-y-1.5">
                <p className="text-xs text-muted-foreground">Ritmo alvo (mm:ss / km)</p>
                <div className="flex items-center gap-2">
                  <input
                    id="step-pace-min"
                    aria-label="Minutos por km"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="5"
                    value={paceMinText}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '').slice(0, 2);
                      setPaceMinText(digits);
                    }}
                    onBlur={() => {
                      const val = parseOptionalInt(paceMinText);
                      if (val !== null) {
                        setPaceMinText(String(Math.min(19, Math.max(2, val))));
                      }
                    }}
                    className={`h-10 w-20 rounded-[var(--radius-md)] border border-border bg-background px-3 text-center text-sm tabular-nums ${NO_SPIN_CLASS}`}
                  />
                  <span className="font-bold text-muted-foreground">:</span>
                  <input
                    id="step-pace-sec"
                    aria-label="Segundos por km"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="00"
                    value={paceSecText}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '').slice(0, 2);
                      setPaceSecText(digits);
                    }}
                    onBlur={() => {
                      const val = parseOptionalInt(paceSecText);
                      if (val !== null) {
                        setPaceSecText(String(Math.min(59, val)).padStart(2, '0'));
                      }
                    }}
                    className={`h-10 w-20 rounded-[var(--radius-md)] border border-border bg-background px-3 text-center text-sm tabular-nums ${NO_SPIN_CLASS}`}
                  />
                  <span className="text-xs font-medium text-muted-foreground">/ km</span>
                </div>
              </div>
            ) : targetType === 'zone' ? (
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
            ) : null}

            {liveEstimate?.distanceIsEstimated && liveEstimate.distanceM > 0 ? (
              <p className="rounded-[var(--radius-md)] bg-surface-muted/70 px-3 py-2 tabular-nums text-xs font-medium text-foreground">
                Estimativa desta etapa: <strong>~{formatDistanceHuman(liveEstimate.distanceM)}</strong>
              </p>
            ) : liveEstimate?.durationIsEstimated && liveEstimate.durationS > 0 ? (
              <p className="rounded-[var(--radius-md)] bg-surface-muted/70 px-3 py-2 tabular-nums text-xs font-medium text-foreground">
                Estimativa desta etapa: <strong>~{formatDurationMmSs(liveEstimate.durationS)}</strong>
              </p>
            ) : null}
          </section>

          {validationError ? (
            <p role="alert" className="text-xs font-medium text-destructive">
              {validationError}
            </p>
          ) : null}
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
