import type { PaceZone } from '../zones/calculator';
import type { WorkoutLeafStep, WorkoutStructureV1 } from './schema';

export interface WorkoutTotals {
  readonly plannedDistanceM: number;
  readonly plannedDurationS: number;
}

function estimateLeafDurationS(
  step: WorkoutLeafStep,
  zoneMap: ReadonlyMap<number, PaceZone>,
): number {
  if (step.duration_s !== undefined) {
    return step.duration_s;
  }
  if (step.distance_m !== undefined) {
    const zone = zoneMap.get(step.zone);
    if (zone) {
      const midPaceSecPerKm = Math.round((zone.min_s_km + zone.max_s_km) / 2);
      return Math.round((step.distance_m * midPaceSecPerKm) / 1000);
    }
  }
  return 0;
}

function estimateLeafDistanceM(
  step: WorkoutLeafStep,
  zoneMap: ReadonlyMap<number, PaceZone>,
): number {
  if (step.distance_m !== undefined) {
    return step.distance_m;
  }
  if (step.duration_s !== undefined) {
    const zone = zoneMap.get(step.zone);
    if (zone) {
      const midPaceSecPerKm = Math.round((zone.min_s_km + zone.max_s_km) / 2);
      if (midPaceSecPerKm > 0) {
        return Math.round((step.duration_s * 1000) / midPaceSecPerKm);
      }
    }
  }
  return 0;
}

export function calculateWorkoutTotals(
  structure: WorkoutStructureV1,
  paceZones?: readonly PaceZone[],
): WorkoutTotals {
  const zoneMap = new Map<number, PaceZone>();
  if (paceZones) {
    for (const z of paceZones) {
      zoneMap.set(z.z, z);
    }
  }

  let plannedDistanceM = 0;
  let plannedDurationS = 0;

  const accumulateLeaf = (leaf: WorkoutLeafStep, multiplier: number) => {
    plannedDistanceM += estimateLeafDistanceM(leaf, zoneMap) * multiplier;
    plannedDurationS += estimateLeafDurationS(leaf, zoneMap) * multiplier;
  };

  for (const step of structure.steps) {
    if (step.kind === 'repeat') {
      for (const inner of step.steps) {
        accumulateLeaf(inner, step.times);
      }
    } else {
      accumulateLeaf(step, 1);
    }
  }

  return { plannedDistanceM, plannedDurationS };
}
