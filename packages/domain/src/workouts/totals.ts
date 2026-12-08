import type { PaceZone } from '../zones/calculator';
import {
  resolveStepDurationType,
  resolveStepTargetType,
  resolveStepZone,
  type WorkoutLeafStep,
  type WorkoutStructureV1,
} from './schema';

export interface WorkoutTotals {
  readonly plannedDistanceM: number;
  readonly plannedDurationS: number;
}

export interface LeafMetricEstimate {
  readonly distanceM: number;
  readonly durationS: number;
  readonly distanceIsEstimated: boolean;
  readonly durationIsEstimated: boolean;
  readonly effectivePaceSecPerKm: number | null;
}

function buildZoneMap(paceZones?: readonly PaceZone[]): Map<number, PaceZone> {
  const zoneMap = new Map<number, PaceZone>();
  if (paceZones) {
    for (const z of paceZones) {
      zoneMap.set(z.z, z);
    }
  }
  return zoneMap;
}

function resolveEffectivePaceSecPerKm(
  step: WorkoutLeafStep,
  zoneMap: ReadonlyMap<number, PaceZone>,
): number | null {
  const targetType = resolveStepTargetType(step);
  if (targetType === 'pace' && step.target_pace_s_per_km != null && step.target_pace_s_per_km > 0) {
    return step.target_pace_s_per_km;
  }
  if (targetType === 'zone') {
    const zoneNumber = resolveStepZone(step);
    const zone = zoneNumber != null ? zoneMap.get(zoneNumber) : undefined;
    if (zone) {
      return Math.round((zone.min_s_km + zone.max_s_km) / 2);
    }
  }
  return null;
}

export function estimateLeafMetrics(
  step: WorkoutLeafStep,
  paceZones?: readonly PaceZone[],
): LeafMetricEstimate {
  const zoneMap = buildZoneMap(paceZones);
  const durationType = resolveStepDurationType(step);
  const effectivePaceSecPerKm = resolveEffectivePaceSecPerKm(step, zoneMap);

  const explicitDistanceM =
    durationType === 'distance' && step.distance_m != null ? step.distance_m : null;
  const explicitDurationS =
    durationType === 'time' && step.duration_s != null ? step.duration_s : null;

  let distanceM = explicitDistanceM ?? 0;
  let durationS = explicitDurationS ?? 0;
  let distanceIsEstimated = false;
  let durationIsEstimated = false;

  if (explicitDistanceM == null && explicitDurationS != null && effectivePaceSecPerKm != null) {
    distanceM = Math.round((explicitDurationS * 1000) / effectivePaceSecPerKm);
    distanceIsEstimated = true;
  }

  if (explicitDurationS == null && explicitDistanceM != null && effectivePaceSecPerKm != null) {
    durationS = Math.round((explicitDistanceM * effectivePaceSecPerKm) / 1000);
    durationIsEstimated = true;
  }

  return {
    distanceM,
    durationS,
    distanceIsEstimated,
    durationIsEstimated,
    effectivePaceSecPerKm,
  };
}

export function calculateWorkoutTotals(
  structure: WorkoutStructureV1,
  paceZones?: readonly PaceZone[],
): WorkoutTotals {
  let plannedDistanceM = 0;
  let plannedDurationS = 0;

  const accumulateLeaf = (leaf: WorkoutLeafStep, multiplier: number) => {
    const metrics = estimateLeafMetrics(leaf, paceZones);
    plannedDistanceM += metrics.distanceM * multiplier;
    plannedDurationS += metrics.durationS * multiplier;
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
