import { formatPaceSecPerKm } from '@/domain/shared/units';
import {
  resolveStepDurationType,
  resolveStepTargetType,
  resolveStepZone,
  type WorkoutLeafStep,
  type WorkoutStructureV1,
  type WorkoutTopLevelStep,
} from '@/domain/workouts/schema';
import { calculateWorkoutTotals, estimateLeafMetrics } from '@/domain/workouts/totals';
import type { PaceZone } from '@/domain/zones/calculator';

export const STEP_KIND_LABELS: Record<WorkoutTopLevelStep['kind'], string> = {
  warmup: 'Aquecimento',
  work: 'Corrida',
  recovery: 'Recuperação',
  cooldown: 'Desaquecimento',
  repeat: 'Bloco de repetição',
};

export const ZONE_BG_CLASS: Record<number, string> = {
  1: 'bg-zone-1',
  2: 'bg-zone-2',
  3: 'bg-zone-3',
  4: 'bg-zone-4',
  5: 'bg-zone-5',
};

export const ZONE_BORDER_CLASS: Record<number, string> = {
  1: 'border-l-zone-1',
  2: 'border-l-zone-2',
  3: 'border-l-zone-3',
  4: 'border-l-zone-4',
  5: 'border-l-zone-5',
};

const ZONE_HEIGHT_PERCENT: Record<number, number> = {
  1: 32,
  2: 48,
  3: 66,
  4: 84,
  5: 100,
};

export function getStepVisualZone(step: WorkoutLeafStep): number {
  const zone = resolveStepZone(step);
  if (zone != null) return zone;
  if (resolveStepTargetType(step) === 'pace' && step.target_pace_s_per_km != null) {
    if (step.target_pace_s_per_km <= 240) return 5;
    if (step.target_pace_s_per_km <= 275) return 4;
    if (step.target_pace_s_per_km <= 315) return 3;
    if (step.target_pace_s_per_km <= 360) return 2;
    return 1;
  }
  return step.kind === 'work' ? 3 : 1;
}

export function formatDistanceHuman(meters: number): string {
  if (meters >= 1000) {
    const km = meters / 1000;
    const formatted = Number.isInteger(km) ? `${km},0` : km.toFixed(1).replace('.', ',');
    return `${formatted} km`;
  }
  return `${meters} m`;
}

export function formatDurationMmSs(seconds: number): string {
  const min = Math.floor(seconds / 60);
  const sec = seconds % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function formatStepDurationOrDistance(step: WorkoutLeafStep): string {
  const durationType = resolveStepDurationType(step);
  if (durationType === 'open') return 'Livre (Lap)';
  if (durationType === 'distance' && step.distance_m != null) {
    return formatDistanceHuman(step.distance_m);
  }
  if (durationType === 'time' && step.duration_s != null) {
    return formatDurationMmSs(step.duration_s);
  }
  return '—';
}

export function formatZonePaceRange(
  zone: number,
  paceZones?: readonly PaceZone[],
): string {
  const match = paceZones?.find((z) => z.z === zone);
  if (!match) return `Z${zone}`;
  const minStr = formatPaceSecPerKm(match.min_s_km).replace('/km', '');
  const maxStr = formatPaceSecPerKm(match.max_s_km);
  return `Z${zone} (${minStr}–${maxStr})`;
}

export function formatStepTarget(
  step: WorkoutLeafStep,
  paceZones?: readonly PaceZone[],
): string {
  const targetType = resolveStepTargetType(step);
  if (targetType === 'pace' && step.target_pace_s_per_km != null) {
    return formatPaceSecPerKm(step.target_pace_s_per_km);
  }
  const zoneNum = resolveStepZone(step);
  if (targetType === 'zone' && zoneNum != null) {
    return formatZonePaceRange(zoneNum, paceZones);
  }
  return 'Sem objetivo';
}

export function formatStepSummary(
  step: WorkoutLeafStep,
  paceZones?: readonly PaceZone[],
): string {
  const measure = formatStepDurationOrDistance(step);
  const target = formatStepTarget(step, paceZones);
  const estimate = estimateLeafMetrics(step, paceZones);

  let estimateSuffix = '';
  if (estimate.distanceIsEstimated && estimate.distanceM > 0) {
    estimateSuffix = ` (~${formatDistanceHuman(estimate.distanceM)})`;
  } else if (estimate.durationIsEstimated && estimate.durationS > 0) {
    estimateSuffix = ` (~${formatDurationMmSs(estimate.durationS)})`;
  }

  return `${measure} · ${target}${estimateSuffix}`;
}

export function formatWorkoutHumanSummary(
  structure: WorkoutStructureV1,
  paceZones?: readonly PaceZone[],
): string {
  const totals = calculateWorkoutTotals(structure, paceZones);
  const parts: string[] = [];
  if (totals.plannedDistanceM > 0) {
    parts.push(`${(totals.plannedDistanceM / 1000).toFixed(1).replace('.', ',')} km`);
  }
  if (totals.plannedDurationS > 0) {
    parts.push(`~${Math.max(1, Math.round(totals.plannedDurationS / 60))} min`);
  }
  return parts.length > 0 ? parts.join(' · ') : 'Sem volume estimado';
}

interface StripSegment {
  weight: number;
  zone: number;
  title: string;
}

function flattenSegments(
  structure: WorkoutStructureV1,
  paceZones?: readonly PaceZone[],
): StripSegment[] {
  const segments: StripSegment[] = [];
  const pushLeaf = (leaf: WorkoutLeafStep) => {
    const metrics = estimateLeafMetrics(leaf, paceZones);
    const weight =
      metrics.distanceM > 0
        ? Math.max(200, metrics.distanceM)
        : metrics.durationS > 0
          ? Math.max(200, metrics.durationS * 3)
          : 400;
    segments.push({
      weight,
      zone: getStepVisualZone(leaf),
      title: `${STEP_KIND_LABELS[leaf.kind]} — ${formatStepSummary(leaf, paceZones)}`,
    });
  };

  for (const step of structure.steps) {
    if (step.kind === 'repeat') {
      const visualLoops = Math.min(step.times, 12);
      for (let i = 0; i < visualLoops; i += 1) {
        for (const inner of step.steps) {
          pushLeaf(inner);
        }
      }
    } else {
      pushLeaf(step);
    }
  }
  return segments;
}

export function WorkoutStrip({
  structure,
  paceZones,
}: {
  structure: WorkoutStructureV1;
  paceZones?: readonly PaceZone[];
}) {
  const segments = flattenSegments(structure, paceZones);
  const totalWeight = segments.reduce((acc, s) => acc + s.weight, 0) || 1;
  const totals = calculateWorkoutTotals(structure, paceZones);
  const summary = formatWorkoutHumanSummary(structure, paceZones);

  return (
    <div className="space-y-2 rounded-[var(--radius-md)] border border-border bg-background p-3">
      <div
        role="img"
        aria-label={`Estrutura do treino: ${summary}`}
        className="flex h-12 w-full items-end gap-0.5 overflow-hidden rounded-[var(--radius-sm)] bg-surface-muted/60 p-1"
      >
        {segments.map((seg, idx) => {
          const widthPct = Math.max(2, (seg.weight / totalWeight) * 100);
          const heightPct = ZONE_HEIGHT_PERCENT[seg.zone] ?? 48;
          return (
            <div
              key={idx}
              title={seg.title}
              className={`rounded-t-[2px] transition-all ${ZONE_BG_CLASS[seg.zone] ?? 'bg-primary'}`}
              style={{
                width: `${widthPct}%`,
                height: `${heightPct}%`,
              }}
            />
          );
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 tabular-nums text-xs">
        <p className="font-semibold text-foreground">{summary}</p>
        <p className="text-muted-foreground">
          Distância est.:{' '}
          <strong className="text-foreground">
            {(totals.plannedDistanceM / 1000).toFixed(1).replace('.', ',')} km
          </strong>{' '}
          · Tempo est.:{' '}
          <strong className="text-foreground">
            {totals.plannedDurationS > 0 ? formatDurationMmSs(totals.plannedDurationS) : '—'}
          </strong>
        </p>
      </div>
    </div>
  );
}
