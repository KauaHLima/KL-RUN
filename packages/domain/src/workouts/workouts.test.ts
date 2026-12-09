import { describe, expect, it } from 'vitest';
import { timeTrialZoneCalculator } from '../zones/calculator';
import { parseWorkoutStructure } from './schema';
import {
  canTransitionWorkoutStatus,
  deriveWorkoutStatus,
  getLocalDateInTimezone,
  transitionWorkoutStatus,
} from './state-machine';
import { formatWorkoutPreview } from './preview';
import { translateWorkoutToGarminPayload } from './garmin-translator';
import { calculateWorkoutTotals, estimateLeafMetrics } from './totals';

describe('workouts schema & totals', () => {
  it('validates section 7.2 structured workout and computes totals', () => {
    const workout = parseWorkoutStructure({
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
      drills: ['mobilidade articular', 'educativos'],
    });

    // Sem zonas: soma apenas distâncias e durações explícitas
    const explicit = calculateWorkoutTotals(workout);
    expect(explicit.plannedDistanceM).toBe(2000 + 8 * 800 + 1000);
    expect(explicit.plannedDurationS).toBe(8 * 120);

    // Com zonas: estima distância das pausas por tempo e duração dos trechos por distância
    const zones = timeTrialZoneCalculator.calculate({ distanceM: 5000, durationS: 1250 });
    const estimated = calculateWorkoutTotals(workout, zones);
    expect(estimated.plannedDistanceM).toBeGreaterThan(explicit.plannedDistanceM);
    expect(estimated.plannedDurationS).toBeGreaterThan(explicit.plannedDurationS);
  });

  it('rejects nested repeat (2nd level), invalid zone, times < 1 and empty step', () => {
    // Repetição aninhada (2º nível) deve ser rejeitada
    expect(() =>
      parseWorkoutStructure({
        version: 1,
        steps: [
          {
            kind: 'repeat',
            times: 2,
            steps: [
              {
                kind: 'repeat',
                times: 4,
                steps: [{ kind: 'work', distance_m: 400, zone: 4 }],
              },
            ],
          },
        ],
      }),
    ).toThrow();

    // Zona fora de 1..5
    expect(() =>
      parseWorkoutStructure({
        version: 1,
        steps: [{ kind: 'work', distance_m: 1000, zone: 6 }],
      }),
    ).toThrow();

    // times < 1
    expect(() =>
      parseWorkoutStructure({
        version: 1,
        steps: [
          {
            kind: 'repeat',
            times: 0,
            steps: [{ kind: 'work', distance_m: 400, zone: 4 }],
          },
        ],
      }),
    ).toThrow();

    // Passo sem distance_m nem duration_s (e sem duration_type: 'open')
    expect(() =>
      parseWorkoutStructure({
        version: 1,
        steps: [{ kind: 'work', zone: 3 }],
      }),
    ).toThrow();
  });

  it('supports time-only steps without km, open/lap steps, and dynamic pace/zone calculations', () => {
    // 1. Etapa só por tempo sem km e sem objetivo
    const timeOnly = parseWorkoutStructure({
      version: 1,
      steps: [{ kind: 'work', duration_type: 'time', duration_s: 1800, target_type: 'none' }],
    });
    expect(calculateWorkoutTotals(timeOnly)).toMatchObject({
      distanceKm: 0,
      durationSeconds: 1800,
      plannedDistanceM: 0,
      plannedDurationS: 1800,
    });

    // 2. 40 min (2400s) a 5:00/km (300s/km) = 8,0 km (8000 m)
    const tempo40 = parseWorkoutStructure({
      version: 1,
      steps: [
        {
          kind: 'work',
          duration_type: 'time',
          duration_s: 2400,
          target_type: 'pace',
          target_pace_s_per_km: 300,
        },
      ],
    });
    const tempoStep = tempo40.steps[0];
    expect(tempoStep?.kind).toBe('work');
    if (tempoStep && tempoStep.kind !== 'repeat') {
      const est = estimateLeafMetrics(tempoStep);
      expect(est.distanceM).toBe(8000);
      expect(est.distanceIsEstimated).toBe(true);
      expect(est.durationS).toBe(2400);
    }
    expect(calculateWorkoutTotals(tempo40)).toMatchObject({
      distanceKm: 8,
      durationSeconds: 2400,
      plannedDistanceM: 8000,
      plannedDurationS: 2400,
    });

    // 3. 10 km (10000 m) a 4:30/km (270s/km) = 45:00 (2700 s)
    const dist10k = parseWorkoutStructure({
      version: 1,
      steps: [
        {
          kind: 'work',
          duration_type: 'distance',
          distance_m: 10000,
          target_type: 'pace',
          target_pace_s_per_km: 270,
        },
      ],
    });
    expect(calculateWorkoutTotals(dist10k)).toMatchObject({
      distanceKm: 10,
      durationSeconds: 2700,
      plannedDistanceM: 10000,
      plannedDurationS: 2700,
    });

    // 4. Repetição 8x (2 min @ 4:00/km + 1 min @ 6:00/km)
    const repeat8x = parseWorkoutStructure({
      version: 1,
      steps: [
        {
          kind: 'repeat',
          times: 8,
          steps: [
            {
              kind: 'work',
              duration_type: 'time',
              duration_s: 120,
              target_type: 'pace',
              target_pace_s_per_km: 240,
            },
            {
              kind: 'recovery',
              duration_type: 'time',
              duration_s: 60,
              target_type: 'pace',
              target_pace_s_per_km: 360,
            },
          ],
        },
      ],
    });
    // Cada volta: 0,5 km + 0,1666... km = 0,6666... km -> 8x = 5,3333... km (5333 m); tempo = 1440s
    const repeatTotals = calculateWorkoutTotals(repeat8x);
    expect(repeatTotals.distanceKm).toBeCloseTo(8 * (120 / 240 + 60 / 360), 6);
    expect(repeatTotals.plannedDistanceM).toBe(5333);
    expect(repeatTotals.plannedDurationS).toBe(8 * 180);

    // 5. Estimativa via zona de ritmo vigente
    const zones = timeTrialZoneCalculator.calculate({ distanceM: 5000, durationS: 1250 });
    const z4 = zones.find((z) => z.z === 4);
    expect(z4).toBeDefined();
    const byZone = parseWorkoutStructure({
      version: 1,
      steps: [
        {
          kind: 'work',
          duration_type: 'time',
          duration_s: 1200,
          target_type: 'zone',
          target_zone: 4,
        },
      ],
    });
    const zoneTotals = calculateWorkoutTotals(byZone, zones);
    const expectedMidPace = ((z4?.min_s_km ?? 0) + (z4?.max_s_km ?? 0)) / 2;
    expect(zoneTotals.plannedDistanceM).toBe(Math.round((1200 * 1000) / expectedMidPace));
    expect(zoneTotals.plannedDurationS).toBe(1200);

    // 6. Modo livre (open/lap), preview e tradução Garmin com ritmo alvo explícito
    const openAndPace = parseWorkoutStructure({
      version: 1,
      steps: [
        { kind: 'warmup', duration_type: 'open', target_type: 'none' },
        {
          kind: 'work',
          duration_type: 'time',
          duration_s: 600,
          target_type: 'pace',
          target_pace_s_per_km: 300,
        },
      ],
    });
    expect(formatWorkoutPreview(openAndPace)).toEqual([
      'Aquecimento: Livre (Lap)',
      'Trabalho: 10:00 a 05:00/km',
    ]);
    const garminPayload = translateWorkoutToGarminPayload({
      title: 'Ritmo',
      structure: openAndPace,
    });
    expect(garminPayload.steps[0]).toMatchObject({ durationType: 'OPEN', targetType: 'OPEN' });
    expect(garminPayload.steps[1]).toMatchObject({ durationType: 'TIME', targetType: 'PACE' });

    // 7. Validações explícitas de duração/meta inconsistentes
    expect(() =>
      parseWorkoutStructure({
        version: 1,
        steps: [{ kind: 'work', duration_type: 'distance', target_type: 'none' }],
      }),
    ).toThrow();
    expect(() =>
      parseWorkoutStructure({
        version: 1,
        steps: [{ kind: 'work', duration_type: 'time', target_type: 'none' }],
      }),
    ).toThrow();
    expect(() =>
      parseWorkoutStructure({
        version: 1,
        steps: [{ kind: 'work', duration_type: 'open', target_type: 'zone' }],
      }),
    ).toThrow();
    expect(() =>
      parseWorkoutStructure({
        version: 1,
        steps: [{ kind: 'work', duration_type: 'open', target_type: 'pace' }],
      }),
    ).toThrow();
  });
});

describe('workouts state machine & timezone derivation', () => {
  it('allows valid transitions and rejects invalid ones', () => {
    expect(transitionWorkoutStatus('planned', 'done')).toBe('done');
    expect(transitionWorkoutStatus('planned', 'partial')).toBe('partial');
    expect(transitionWorkoutStatus('planned', 'skipped')).toBe('skipped');
    expect(transitionWorkoutStatus('skipped', 'done')).toBe('done');
    expect(canTransitionWorkoutStatus('done', 'skipped')).toBe(false);
    expect(() => transitionWorkoutStatus('done', 'skipped')).toThrow(
      /INVALID_WORKOUT_TRANSITION/,
    );
    expect(() => transitionWorkoutStatus('planned', 'planned')).toThrow(
      /INVALID_WORKOUT_TRANSITION/,
    );
  });

  it('does NOT mark a 21:00 Brasília workout as skipped at 00:00 UTC next day', () => {
    // 2026-12-08T00:00:00Z === 2026-12-07 21:00 em America/Sao_Paulo
    const nowUtcMidnight = new Date('2026-12-08T00:00:00Z');
    expect(getLocalDateInTimezone(nowUtcMidnight, 'America/Sao_Paulo')).toBe('2026-12-07');

    expect(
      deriveWorkoutStatus({
        storedStatus: 'planned',
        scheduledOn: '2026-12-07',
        athleteTimezone: 'America/Sao_Paulo',
        now: nowUtcMidnight,
      }),
    ).toBe('planned');

    // Às 00:05 em Brasília (03:05 UTC), o dia virou para 2026-12-08 -> skipped
    const nextDayBrasilia = new Date('2026-12-08T03:05:00Z');
    expect(
      deriveWorkoutStatus({
        storedStatus: 'planned',
        scheduledOn: '2026-12-07',
        athleteTimezone: 'America/Sao_Paulo',
        now: nextDayBrasilia,
      }),
    ).toBe('skipped');

    // Estado já concluído nunca vira skipped
    expect(
      deriveWorkoutStatus({
        storedStatus: 'done',
        scheduledOn: '2026-12-07',
        athleteTimezone: 'America/Sao_Paulo',
        now: nextDayBrasilia,
      }),
    ).toBe('done');
  });
});
