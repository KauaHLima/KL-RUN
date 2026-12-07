import { formatPaceSecPerKm } from '../shared/units';
import type { PaceZone } from '../zones/calculator';
import type { WorkoutLeafStep, WorkoutStructureV1 } from './schema';

const KIND_LABELS: Record<WorkoutLeafStep['kind'], string> = {
  warmup: 'Aquecimento',
  work: 'Trabalho',
  recovery: 'Recuperação',
  cooldown: 'Desaquecimento',
};

function formatDistancePtBr(distanceM: number): string {
  if (distanceM >= 1000) {
    const km = (distanceM / 1000).toFixed(distanceM % 1000 === 0 ? 0 : 1).replace('.', ',');
    return `${km} km`;
  }
  return `${distanceM} m`;
}

function formatDurationMmSs(durationS: number): string {
  const min = Math.floor(durationS / 60);
  const sec = durationS % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

function formatZoneRange(zoneNumber: number, zoneMap: ReadonlyMap<number, PaceZone>): string {
  const zone = zoneMap.get(zoneNumber);
  if (!zone) return `Z${zoneNumber}`;
  return `Z${zoneNumber} (${formatPaceSecPerKm(zone.min_s_km)}–${formatPaceSecPerKm(zone.max_s_km)})`;
}

function formatLeaf(step: WorkoutLeafStep, zoneMap: ReadonlyMap<number, PaceZone>): string {
  const label = step.label ?? KIND_LABELS[step.kind];
  const parts: string[] = [];
  if (step.distance_m !== undefined) parts.push(formatDistancePtBr(step.distance_m));
  if (step.duration_s !== undefined) parts.push(formatDurationMmSs(step.duration_s));
  const target = parts.join(' / ');
  return `${label}: ${target} em ${formatZoneRange(step.zone, zoneMap)}`;
}

export function formatWorkoutPreview(
  structure: WorkoutStructureV1,
  paceZones?: readonly PaceZone[],
): string[] {
  const zoneMap = new Map<number, PaceZone>();
  if (paceZones) {
    for (const z of paceZones) zoneMap.set(z.z, z);
  }

  return structure.steps.map((step) => {
    if (step.kind === 'repeat') {
      const inner = step.steps.map((leaf) => formatLeaf(leaf, zoneMap)).join(' + ');
      return `${step.times}x [${inner}]`;
    }
    return formatLeaf(step, zoneMap);
  });
}

export interface PlanWeekSlot {
  readonly weekIndex: number;
  readonly startsOn: string;
}

export function generatePlanWeekDates(startsOn: string, endsOn: string): PlanWeekSlot[] {
  if (endsOn < startsOn) return [];
  const [sy, sm, sd] = startsOn.split('-').map(Number);
  const [ey, em, ed] = endsOn.split('-').map(Number);
  const cursor = new Date(Date.UTC(sy ?? 1970, (sm ?? 1) - 1, sd ?? 1));
  const end = new Date(Date.UTC(ey ?? 1970, (em ?? 1) - 1, ed ?? 1));

  const weeks: PlanWeekSlot[] = [];
  let index = 1;
  while (cursor <= end && index <= 52) {
    weeks.push({ weekIndex: index, startsOn: cursor.toISOString().slice(0, 10) });
    cursor.setUTCDate(cursor.getUTCDate() + 7);
    index += 1;
  }
  return weeks;
}
