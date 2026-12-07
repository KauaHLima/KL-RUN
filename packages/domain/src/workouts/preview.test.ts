import { describe, expect, it } from 'vitest';
import { resolveEffectiveZoneSet } from '../zones/resolve';
import { formatWorkoutPreview, generatePlanWeekDates } from './preview';
import { parseWorkoutStructure } from './schema';

describe('workout preview, zone resolution and week generation', () => {
  it('resolves the latest pace_zone_set valid on or before scheduledOn', () => {
    const sets = [
      { id: 'z-old', validFrom: '2026-10-01', method: 'manual' as const, zones: [] },
      { id: 'z-mid', validFrom: '2026-11-15', method: 'time_trial' as const, zones: [] },
      { id: 'z-future', validFrom: '2026-12-20', method: 'time_trial' as const, zones: [] },
    ];
    expect(resolveEffectiveZoneSet(sets, '2026-12-07')?.id).toBe('z-mid');
    expect(resolveEffectiveZoneSet(sets, '2026-09-01')).toBeNull();
  });

  it('formats structured workout preview with mm:ss/km pace ranges', () => {
    const structure = parseWorkoutStructure({
      version: 1,
      steps: [
        { kind: 'warmup', distance_m: 2000, zone: 1 },
        {
          kind: 'repeat',
          times: 4,
          steps: [
            { kind: 'work', distance_m: 800, zone: 4 },
            { kind: 'recovery', duration_s: 90, zone: 1 },
          ],
        },
      ],
    });

    const lines = formatWorkoutPreview(structure, [
      { z: 1, min_s_km: 345, max_s_km: 375 },
      { z: 4, min_s_km: 255, max_s_km: 270 },
    ]);

    expect(lines[0]).toBe('Aquecimento: 2 km em Z1 (05:45/km–06:15/km)');
    expect(lines[1]).toContain('4x [Trabalho: 800 m em Z4 (04:15/km–04:30/km)');
    expect(lines[1]).toContain('Recuperação: 01:30 em Z1 (05:45/km–06:15/km)');
  });

  it('generates weekly slots for a plan range', () => {
    const weeks = generatePlanWeekDates('2026-12-07', '2026-12-28');
    expect(weeks).toHaveLength(4);
    expect(weeks[0]).toEqual({ weekIndex: 1, startsOn: '2026-12-07' });
    expect(weeks[3]).toEqual({ weekIndex: 4, startsOn: '2026-12-28' });
    expect(generatePlanWeekDates('2026-12-28', '2026-12-07')).toEqual([]);
  });
});
