import type { PaceZone } from '../zones/calculator';
import type { WorkoutLeafStep, WorkoutStructureV1 } from './schema';

export interface GarminWorkoutStep {
  readonly type: 'WorkoutStep';
  readonly stepOrder: number;
  readonly intensity: 'WARMUP' | 'ACTIVE' | 'RECOVERY' | 'COOLDOWN';
  readonly durationType: 'DISTANCE' | 'TIME';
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
  const zone = zoneMap.get(step.zone);
  const hasDistance = step.distance_m !== undefined;

  return {
    type: 'WorkoutStep',
    stepOrder: order,
    intensity: INTENSITY_MAP[step.kind],
    durationType: hasDistance ? 'DISTANCE' : 'TIME',
    durationValue: hasDistance ? (step.distance_m ?? 0) : (step.duration_s ?? 0),
    targetType: zone ? 'PACE' : 'OPEN',
    ...(zone
      ? {
          // Menor velocidade (m/s) corresponde ao maior s/km; maior velocidade ao menor s/km
          targetValueLow: secPerKmToMetersPerSec(zone.max_s_km),
          targetValueHigh: secPerKmToMetersPerSec(zone.min_s_km),
        }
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
