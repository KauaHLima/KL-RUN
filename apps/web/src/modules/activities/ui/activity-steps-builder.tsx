'use client';

import * as React from 'react';
import { ArrowDown, ArrowUp, Minus, Plus, Repeat, Trash2, X } from 'lucide-react';
import { calculatePaceSecPerKm, formatPaceSecPerKm } from '@/domain/shared/units';
import { Button } from '@/components/ui/button';
import { DurationPicker } from '@/components/ui/duration-picker';

export interface LoggedStepLeaf {
  id: string;
  kind: 'warmup' | 'work' | 'recovery' | 'cooldown';
  distance_m?: number;
  duration_s?: number;
  zone: number;
  label?: string;
}

export interface LoggedStepRepeat {
  id: string;
  kind: 'repeat';
  times: number;
  steps: LoggedStepLeaf[];
}

export type LoggedActivityStep = LoggedStepLeaf | LoggedStepRepeat;

const KIND_LABELS: Record<LoggedStepLeaf['kind'], string> = {
  warmup: 'Aquecimento',
  work: 'Tiro / Principal',
  recovery: 'Recuperação',
  cooldown: 'Desaquecimento',
};

const ZONE_BAR_COLOR: Record<number, string> = {
  1: '#60A5FA',
  2: '#34D399',
  3: '#FBBF24',
  4: '#F97316',
  5: '#EF4444',
};

const ZONE_HEIGHT_PCT: Record<number, number> = {
  1: 36,
  2: 52,
  3: 68,
  4: 86,
  5: 100,
};

function uid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `st-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createInitialStructuredSteps(): LoggedActivityStep[] {
  return [
    { id: uid(), kind: 'warmup', distance_m: 2000, duration_s: 660, zone: 1 },
    {
      id: uid(),
      kind: 'repeat',
      times: 6,
      steps: [
        { id: uid(), kind: 'work', distance_m: 800, duration_s: 210, zone: 4 },
        { id: uid(), kind: 'recovery', distance_m: 200, duration_s: 90, zone: 1 },
      ],
    },
    { id: uid(), kind: 'cooldown', distance_m: 1000, duration_s: 360, zone: 1 },
  ];
}

export function computeLoggedStepsTotals(steps: readonly LoggedActivityStep[]): {
  totalDistanceM: number;
  totalDurationS: number;
} {
  let totalDistanceM = 0;
  let totalDurationS = 0;

  for (const step of steps) {
    if (step.kind === 'repeat') {
      for (const inner of step.steps) {
        totalDistanceM += (inner.distance_m ?? 0) * step.times;
        totalDurationS += (inner.duration_s ?? 0) * step.times;
      }
    } else {
      totalDistanceM += step.distance_m ?? 0;
      totalDurationS += step.duration_s ?? 0;
    }
  }

  return { totalDistanceM, totalDurationS };
}

function formatHms(totalSec: number): string {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatDistShort(meters?: number): string {
  if (!meters || meters <= 0) return '';
  if (meters >= 1000) {
    const km = meters / 1000;
    return `${Number.isInteger(km) ? km : km.toFixed(1).replace('.', ',')} km`;
  }
  return `${meters} m`;
}

function formatTimeShort(seconds?: number): string {
  if (!seconds || seconds <= 0) return '';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatLeafMeta(step: LoggedStepLeaf): string {
  const parts = [formatDistShort(step.distance_m), formatTimeShort(step.duration_s), `Z${step.zone}`].filter(Boolean);
  return parts.join(' · ');
}

function StepEditModal({
  step,
  onClose,
  onApply,
}: {
  step: LoggedStepLeaf;
  onClose: () => void;
  onApply: (next: LoggedStepLeaf) => void;
}) {
  const [kind, setKind] = React.useState<LoggedStepLeaf['kind']>(step.kind);
  const [unit, setUnit] = React.useState<'km' | 'm'>(
    (step.distance_m ?? 0) >= 1000 && (step.distance_m ?? 0) % 100 === 0 ? 'km' : 'm',
  );
  const [distText, setDistText] = React.useState<string>(() => {
    if (!step.distance_m) return '';
    return unit === 'km'
      ? String(step.distance_m / 1000).replace('.', ',')
      : String(step.distance_m);
  });
  const [durationS, setDurationS] = React.useState<number>(step.duration_s ?? 0);
  const [zone, setZone] = React.useState<number>(step.zone);
  const [label, setLabel] = React.useState<string>(step.label ?? '');

  function handleSave() {
    const num = Number(distText.trim().replace(',', '.'));
    const distance_m =
      distText.trim() !== '' && Number.isFinite(num) && num > 0
        ? unit === 'km'
          ? Math.round(num * 1000)
          : Math.round(num)
        : undefined;

    onApply({
      id: step.id,
      kind,
      distance_m,
      duration_s: durationS > 0 ? durationS : undefined,
      zone,
      label: label.trim() || undefined,
    });
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-end justify-end bg-black/60 md:items-stretch"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full flex-col overflow-y-auto rounded-t-2xl border-t border-border bg-surface p-5 shadow-xl md:h-full md:max-h-none md:max-w-md md:rounded-none md:border-t-0 md:border-l">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h3 className="font-display text-base font-bold">Editar etapa</h3>
          <button type="button" onClick={onClose} aria-label="Fechar">
            <X className="h-4 w-4 text-muted-foreground" />
          </button>
        </div>

        <div className="mt-4 flex-1 space-y-5">
          <div>
            <label htmlFor="log-step-kind" className="block text-xs font-medium text-muted-foreground">
              Tipo
            </label>
            <select
              id="log-step-kind"
              value={kind}
              onChange={(e) => {
                const nextKind = e.target.value as LoggedStepLeaf['kind'];
                setKind(nextKind);
                setZone(nextKind === 'work' ? 4 : 1);
              }}
              className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
            >
              {(Object.keys(KIND_LABELS) as Array<LoggedStepLeaf['kind']>).map((k) => (
                <option key={k} value={k}>
                  {KIND_LABELS[k]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="log-step-dist" className="block text-xs font-medium text-muted-foreground">
              Distância (opcional)
            </label>
            <div className="mt-1 flex gap-2">
              <input
                id="log-step-dist"
                type="text"
                inputMode={unit === 'km' ? 'decimal' : 'numeric'}
                placeholder={unit === 'km' ? '2,0' : '800'}
                value={distText}
                onChange={(e) =>
                  setDistText(
                    unit === 'km'
                      ? e.target.value.replace(/[^0-9.,]/g, '')
                      : e.target.value.replace(/\D/g, ''),
                  )
                }
                className="h-10 flex-1 rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm tabular-nums"
              />
              <div className="inline-flex rounded-[var(--radius-md)] bg-surface-muted p-1">
                {(['km', 'm'] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setUnit(u)}
                    className={`rounded-[var(--radius-sm)] px-2.5 text-xs font-semibold ${
                      unit === u ? 'bg-surface text-foreground' : 'text-muted-foreground'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-medium text-muted-foreground">Tempo (HH : MM : SS)</p>
            <DurationPicker valueSeconds={durationS} onChange={setDurationS} />
          </div>

          <div>
            <p className="mb-1.5 text-xs font-medium text-muted-foreground">Zona / Intensidade</p>
            <div className="grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5].map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => setZone(z)}
                  className={`h-9 rounded-[var(--radius-md)] border text-xs font-bold transition-colors ${
                    zone === z
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Z{z}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="log-step-note" className="block text-xs font-medium text-muted-foreground">
              Observação curta (opcional)
            </label>
            <input
              id="log-step-note"
              type="text"
              maxLength={80}
              placeholder="Ex.: Subida leve, trote solto"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
            />
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="button" onClick={handleSave}>
            Aplicar etapa
          </Button>
        </div>
      </div>
    </div>
  );
}

export function ActivityStepsBuilder({
  steps,
  onChange,
}: {
  steps: LoggedActivityStep[];
  onChange: (next: LoggedActivityStep[]) => void;
}) {
  const [editing, setEditing] = React.useState<{ topIdx: number; innerIdx?: number } | null>(null);

  const totals = React.useMemo(() => computeLoggedStepsTotals(steps), [steps]);
  const avgPace = calculatePaceSecPerKm(totals.totalDistanceM, totals.totalDurationS);

  const barSegments = React.useMemo(() => {
    const list: Array<{ weight: number; zone: number }> = [];
    for (const s of steps) {
      if (s.kind === 'repeat') {
        const loops = Math.min(s.times, 10);
        for (let i = 0; i < loops; i += 1) {
          for (const inner of s.steps) {
            list.push({
              weight: Math.max(200, inner.distance_m ?? (inner.duration_s ?? 60) * 3),
              zone: inner.zone,
            });
          }
        }
      } else {
        list.push({
          weight: Math.max(200, s.distance_m ?? (s.duration_s ?? 60) * 3),
          zone: s.zone,
        });
      }
    }
    return list;
  }, [steps]);

  const totalWeight = barSegments.reduce((acc, s) => acc + s.weight, 0) || 1;

  const editingLeaf = React.useMemo((): LoggedStepLeaf | null => {
    if (!editing) return null;
    const top = steps[editing.topIdx];
    if (!top) return null;
    if (top.kind === 'repeat') {
      return editing.innerIdx !== undefined ? (top.steps[editing.innerIdx] ?? null) : null;
    }
    return top;
  }, [editing, steps]);

  function addLeaf(kind: LoggedStepLeaf['kind']) {
    const newLeaf: LoggedStepLeaf = {
      id: uid(),
      kind,
      distance_m: kind === 'recovery' ? 200 : 1000,
      duration_s: kind === 'recovery' ? 90 : 300,
      zone: kind === 'work' ? 4 : 1,
    };
    const next = [...steps, newLeaf];
    onChange(next);
    setEditing({ topIdx: next.length - 1 });
  }

  function addRepeat() {
    onChange([
      ...steps,
      {
        id: uid(),
        kind: 'repeat',
        times: 6,
        steps: [
          { id: uid(), kind: 'work', distance_m: 800, duration_s: 210, zone: 4 },
          { id: uid(), kind: 'recovery', distance_m: 200, duration_s: 90, zone: 1 },
        ],
      },
    ]);
  }

  function move(idx: number, delta: -1 | 1) {
    const target = idx + delta;
    if (target < 0 || target >= steps.length) return;
    const copy = [...steps];
    const a = copy[idx];
    const b = copy[target];
    if (!a || !b) return;
    copy[idx] = b;
    copy[target] = a;
    onChange(copy);
  }

  function remove(idx: number) {
    if (steps.length <= 1) return;
    onChange(steps.filter((_, i) => i !== idx));
  }

  function changeTimes(idx: number, delta: -1 | 1) {
    onChange(
      steps.map((s, i) =>
        i === idx && s.kind === 'repeat'
          ? { ...s, times: Math.max(1, Math.min(30, s.times + delta)) }
          : s,
      ),
    );
  }

  function applyEdited(nextLeaf: LoggedStepLeaf) {
    if (!editing) return;
    onChange(
      steps.map((s, i) => {
        if (i !== editing.topIdx) return s;
        if (s.kind === 'repeat' && editing.innerIdx !== undefined) {
          return {
            ...s,
            steps: s.steps.map((inner, ii) => (ii === editing.innerIdx ? nextLeaf : inner)),
          };
        }
        return nextLeaf;
      }),
    );
  }

  return (
    <div className="space-y-4">
      {/* Mini gráfico de barras Z1–Z5 + totais ao vivo */}
      <div className="space-y-2.5 border-y border-border py-3">
        <div
          role="img"
          aria-label="Intensidade das etapas do treino"
          className="flex h-10 w-full items-end gap-0.5 rounded-[var(--radius-sm)] bg-surface-muted/50 p-1"
        >
          {barSegments.map((seg, i) => (
            <div
              key={i}
              className="rounded-t-[2px] transition-all"
              style={{
                width: `${Math.max(2, (seg.weight / totalWeight) * 100)}%`,
                height: `${ZONE_HEIGHT_PCT[seg.zone] ?? 40}%`,
                backgroundColor: ZONE_BAR_COLOR[seg.zone] ?? '#60A5FA',
              }}
            />
          ))}
        </div>
        <div className="grid grid-cols-3 divide-x divide-border tabular-nums text-xs">
          <div className="pr-2">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Distância</p>
            <p className="font-display text-sm font-bold">
              {(totals.totalDistanceM / 1000).toFixed(2).replace('.', ',')} km
            </p>
          </div>
          <div className="px-2">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Tempo</p>
            <p className="font-display text-sm font-bold">{formatHms(totals.totalDurationS)}</p>
          </div>
          <div className="pl-2">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Ritmo médio</p>
            <p className="font-display text-sm font-bold">
              {avgPace ? formatPaceSecPerKm(avgPace) : '--:--/km'}
            </p>
          </div>
        </div>
      </div>

      {/* Lista editorial limpa de etapas */}
      <ul className="divide-y divide-border">
        {steps.map((step, idx) => {
          if (step.kind === 'repeat') {
            return (
              <li key={step.id} className="space-y-2 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Repeat className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span className="text-xs font-bold uppercase tracking-wide">Repetição</span>
                    <div className="inline-flex items-center rounded-[var(--radius-sm)] border border-border bg-background">
                      <button
                        type="button"
                        aria-label="Diminuir séries"
                        onClick={() => changeTimes(idx, -1)}
                        className="inline-flex h-6 w-6 items-center justify-center hover:bg-surface-muted"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="px-2 tabular-nums text-xs font-bold">{step.times}x</span>
                      <button
                        type="button"
                        aria-label="Aumentar séries"
                        onClick={() => changeTimes(idx, 1)}
                        className="inline-flex h-6 w-6 items-center justify-center hover:bg-surface-muted"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5">
                    <button type="button" disabled={idx === 0} onClick={() => move(idx, -1)} aria-label="Subir" className="p-1 text-muted-foreground disabled:opacity-30">
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" disabled={idx === steps.length - 1} onClick={() => move(idx, 1)} aria-label="Descer" className="p-1 text-muted-foreground disabled:opacity-30">
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" disabled={steps.length <= 1} onClick={() => remove(idx)} aria-label="Remover" className="p-1 text-muted-foreground hover:text-destructive disabled:opacity-30">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div className="space-y-1.5 border-l-2 border-border pl-3">
                  {step.steps.map((inner, innerIdx) => (
                    <button
                      key={inner.id}
                      type="button"
                      onClick={() => setEditing({ topIdx: idx, innerIdx })}
                      className="flex w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] border-l-4 bg-background px-3 py-2 text-left text-xs hover:bg-surface-muted/50"
                      style={{ borderLeftColor: ZONE_BAR_COLOR[inner.zone] ?? '#60A5FA' }}
                    >
                      <span className="font-semibold text-foreground">
                        {KIND_LABELS[inner.kind]}
                        {inner.label ? ` · ${inner.label}` : ''}
                      </span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        {formatLeafMeta(inner)}
                      </span>
                    </button>
                  ))}
                </div>
              </li>
            );
          }

          return (
            <li key={step.id} className="flex items-center gap-2 py-2.5">
              <button
                type="button"
                onClick={() => setEditing({ topIdx: idx })}
                className="flex flex-1 items-center justify-between gap-2 rounded-[var(--radius-sm)] border-l-4 bg-background px-3 py-2 text-left text-xs hover:bg-surface-muted/50"
                style={{ borderLeftColor: ZONE_BAR_COLOR[step.zone] ?? '#60A5FA' }}
              >
                <span className="font-semibold text-foreground">
                  {KIND_LABELS[step.kind]}
                  {step.label ? ` · ${step.label}` : ''}
                </span>
                <span className="shrink-0 tabular-nums text-muted-foreground">
                  {formatLeafMeta(step)}
                </span>
              </button>
              <div className="flex shrink-0 items-center gap-0.5">
                <button type="button" disabled={idx === 0} onClick={() => move(idx, -1)} aria-label="Subir" className="p-1 text-muted-foreground disabled:opacity-30">
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button type="button" disabled={idx === steps.length - 1} onClick={() => move(idx, 1)} aria-label="Descer" className="p-1 text-muted-foreground disabled:opacity-30">
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button type="button" disabled={steps.length <= 1} onClick={() => remove(idx)} aria-label="Remover" className="p-1 text-muted-foreground hover:text-destructive disabled:opacity-30">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {/* Ações rápidas de adição */}
      <div className="flex flex-wrap gap-1.5">
        <Button type="button" size="sm" variant="outline" onClick={() => addLeaf('warmup')}>
          + Aquecimento
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => addLeaf('work')}>
          + Tiro / Principal
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => addLeaf('recovery')}>
          + Recuperação
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => addLeaf('cooldown')}>
          + Desaquecimento
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={addRepeat} className="gap-1">
          <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
          <span>+ Repetição</span>
        </Button>
      </div>

      {editing && editingLeaf ? (
        <StepEditModal
          key={editingLeaf.id}
          step={editingLeaf}
          onClose={() => setEditing(null)}
          onApply={applyEdited}
        />
      ) : null}
    </div>
  );
}
