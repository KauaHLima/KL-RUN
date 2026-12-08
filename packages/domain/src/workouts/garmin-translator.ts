import type { PaceZone } from '../zones/calculator';
import {
  resolveStepDurationType,
  resolveStepTargetType,
  resolveStepZone,
  type WorkoutLeafStep,
  type WorkoutStructureV1,
} from './schema';

export interface GarminWorkoutStep {
  readonly type: 'WorkoutStep';
  readonly stepOrder: number;
  readonly intensity: 'WARMUP' | 'ACTIVE' | 'RECOVERY' | 'COOLDOWN';
  readonly durationType: 'DISTANCE' | 'TIME' | 'OPEN';
  readonly durationValue: number;
  readonly targetType: 'PACE' | 'OPEN';
  readonly targetValueLow?: number; // m/s (mais lento)
  readonly targetValueHigh?: number; // m/s (mais rápido)
  readonly description?: string;
}

export interface GarminRepeatStep {
  readonly type: 'WorkoutRepeatStep';
  readonly stepOrder: number;
  readonly repeatType: 'REPEAT_UNTIL_STEPS_CMPLT';
  readonly repeatValue: number;
  readonly steps: readonly GarminWorkoutStep[];
}

export interface GarminTrainingPayload {
  readonly workoutName: string;
  readonly description?: string;
  readonly sport: 'RUNNING';
  readonly steps: readonly (GarminWorkoutStep | GarminRepeatStep)[];
}

const INTENSITY_MAP: Record<WorkoutLeafStep['kind'], GarminWorkoutStep['intensity']> = {
  warmup: 'WARMUP',
  work: 'ACTIVE',
  recovery: 'RECOVERY',
  cooldown: 'COOLDOWN',
};

function secPerKmToMetersPerSec(secPerKm: number): number {
  return Number((1000 / secPerKm).toFixed(3));
}

function translateLeaf(
  step: WorkoutLeafStep,
  order: number,
  zoneMap: ReadonlyMap<number, PaceZone>,
): GarminWorkoutStep {
  const durationType = resolveStepDurationType(step);
  const targetType = resolveStepTargetType(step);
  const zoneNum = resolveStepZone(step);
  const zone = zoneNum != null ? zoneMap.get(zoneNum) : undefined;

  let targetPaceLow: number | undefined;
  let targetPaceHigh: number | undefined;
  let garminTargetType: 'PACE' | 'OPEN' = 'OPEN';

  if (targetType === 'pace' && step.target_pace_s_per_km != null) {
    garminTargetType = 'PACE';
    const pace = step.target_pace_s_per_km;
    targetPaceLow = secPerKmToMetersPerSec(pace + 5);
    targetPaceHigh = secPerKmToMetersPerSec(Math.max(120, pace - 5));
  } else if (zone) {
    garminTargetType = 'PACE';
    // Menor velocidade (m/s) corresponde ao maior s/km; maior velocidade ao menor s/km
    targetPaceLow = secPerKmToMetersPerSec(zone.max_s_km);
    targetPaceHigh = secPerKmToMetersPerSec(zone.min_s_km);
  }

  return {
    type: 'WorkoutStep',
    stepOrder: order,
    intensity: INTENSITY_MAP[step.kind],
    durationType:
      durationType === 'distance' ? 'DISTANCE' : durationType === 'time' ? 'TIME' : 'OPEN',
    durationValue:
      durationType === 'distance'
        ? (step.distance_m ?? 0)
        : durationType === 'time'
          ? (step.duration_s ?? 0)
          : 0,
    targetType: garminTargetType,
    ...(targetPaceLow !== undefined && targetPaceHigh !== undefined
      ? { targetValueLow: targetPaceLow, targetValueHigh: targetPaceHigh }
      : {}),
    ...(step.label ? { description: step.label } : {}),
  };
}

export function translateWorkoutToGarminPayload(input: {
  title: string;
  description?: string | null;
  structure: WorkoutStructureV1;
  paceZones?: readonly PaceZone[];
}): GarminTrainingPayload {
  const zoneMap = new Map<number, PaceZone>();
  if (input.paceZones) {
    for (const z of input.paceZones) zoneMap.set(z.z, z);
  }

  let order = 1;
  const steps: (GarminWorkoutStep | GarminRepeatStep)[] = [];

  for (const step of input.structure.steps) {
    if (step.kind === 'repeat') {
      const innerSteps = step.steps.map((leaf, idx) =>
        translateLeaf(leaf, idx + 1, zoneMap),
      );
      steps.push({
        type: 'WorkoutRepeatStep',
        stepOrder: order++,
        repeatType: 'REPEAT_UNTIL_STEPS_CMPLT',
        repeatValue: step.times,
        steps: innerSteps,
      });
    } else {
      steps.push(translateLeaf(step, order++, zoneMap));
    }
  }

  return {
    workoutName: input.title,
    ...(input.description ? { description: input.description } : {}),
    sport: 'RUNNING',
    steps,
  };
}
