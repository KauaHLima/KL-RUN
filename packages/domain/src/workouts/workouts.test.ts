import { describe, expect, it } from 'vitest';
import { timeTrialZoneCalculator } from '../zones/calculator';
import { parseWorkoutStructure } from './schema';
import {
  canTransitionWorkoutStatus,
  deriveWorkoutStatus,
  getLocalDateInTimezone,
  transitionWorkoutStatus,
} from './state-machine';
import { calculateWorkoutTotals } from './totals';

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

    // Passo sem distance_m nem duration_s
    expect(() =>
      parseWorkoutStructure({
        version: 1,
        steps: [{ kind: 'work', zone: 3 }],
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
