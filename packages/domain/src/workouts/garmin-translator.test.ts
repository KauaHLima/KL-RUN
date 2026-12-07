import { describe, expect, it } from 'vitest';
import { translateWorkoutToGarminPayload } from './garmin-translator';
import { parseWorkoutStructure } from './schema';

describe('translateWorkoutToGarminPayload', () => {
  it('translates section 7.2 structured workout with repeat block and frozen pace zones', () => {
    const structure = parseWorkoutStructure({
      version: 1,
      steps: [
        { kind: 'warmup', label: 'Aquecimento', distance_m: 2000, zone: 1 },
        {
          kind: 'repeat',
          times: 8,
          steps: [
            { kind: 'work', distance_m: 800, zone: 4 },
            { kind: 'recovery', duration_s: 120, zone: 1 },
          ],
        },
        { kind: 'cooldown', label: 'Desaquecimento', distance_m: 1000, zone: 1 },
      ],
    });

    const payload = translateWorkoutToGarminPayload({
      title: 'Intervalado 8x800m',
      description: 'Manter postura na recuperação',
      structure,
      paceZones: [
        { z: 1, min_s_km: 360, max_s_km: 400 },
        { z: 4, min_s_km: 250, max_s_km: 270 },
      ],
    });

    expect(payload.sport).toBe('RUNNING');
    expect(payload.workoutName).toBe('Intervalado 8x800m');
    expect(payload.steps).toHaveLength(3);

    const warmup = payload.steps[0];
    expect(warmup?.type).toBe('WorkoutStep');
    if (warmup?.type === 'WorkoutStep') {
      expect(warmup.intensity).toBe('WARMUP');
      expect(warmup.durationType).toBe('DISTANCE');
      expect(warmup.durationValue).toBe(2000);
      expect(warmup.targetType).toBe('PACE');
      expect(warmup.targetValueLow).toBe(2.5); // 1000 / 400
      expect(warmup.targetValueHigh).toBeCloseTo(2.778, 3); // 1000 / 360
    }

    const repeat = payload.steps[1];
    expect(repeat?.type).toBe('WorkoutRepeatStep');
    if (repeat?.type === 'WorkoutRepeatStep') {
      expect(repeat.repeatValue).toBe(8);
      expect(repeat.steps).toHaveLength(2);
      expect(repeat.steps[0]?.intensity).toBe('ACTIVE');
      expect(repeat.steps[0]?.durationValue).toBe(800);
      expect(repeat.steps[1]?.intensity).toBe('RECOVERY');
      expect(repeat.steps[1]?.durationType).toBe('TIME');
      expect(repeat.steps[1]?.durationValue).toBe(120);
    }
  });
});
