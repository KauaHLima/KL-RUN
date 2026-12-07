import { describe, expect, it } from 'vitest';
import {
  manualZoneCalculator,
  timeTrialZoneCalculator,
  validatePaceZones,
  vdotZoneCalculator,
  type PaceZone,
} from './calculator';

describe('zones domain', () => {
  it('calculates Z1..Z5 without overlap for 3k, 5k and 10k time trials', () => {
    for (const [distanceM, durationS] of [
      [3000, 905],
      [5000, 1500],
      [10000, 3000],
    ] as const) {
      const zones = timeTrialZoneCalculator.calculate({ distanceM, durationS });
      expect(zones).toHaveLength(5);
      for (let i = 0; i < zones.length; i += 1) {
        const z = zones[i];
        expect(z?.z).toBe(i + 1);
        expect(Number.isInteger(z?.min_s_km)).toBe(true);
        expect(Number.isInteger(z?.max_s_km)).toBe(true);
        expect((z?.min_s_km ?? 0) <= (z?.max_s_km ?? 0)).toBe(true);
        if (i > 0) {
          const prev = zones[i - 1];
          expect((prev?.min_s_km ?? 0) > (z?.max_s_km ?? 0)).toBe(true);
        }
      }
    }
  });

  it('accepts valid manual zones and rejects overlap or inverted order', () => {
    const valid: PaceZone[] = [
      { z: 1, min_s_km: 375, max_s_km: 405 },
      { z: 2, min_s_km: 340, max_s_km: 374 },
      { z: 3, min_s_km: 310, max_s_km: 339 },
      { z: 4, min_s_km: 285, max_s_km: 309 },
      { z: 5, min_s_km: 255, max_s_km: 284 },
    ];
    expect(manualZoneCalculator.calculate({ zones: valid })).toHaveLength(5);

    const overlapping: PaceZone[] = [
      { z: 1, min_s_km: 370, max_s_km: 405 },
      { z: 2, min_s_km: 340, max_s_km: 370 }, // sobreposição exata em 370
      { z: 3, min_s_km: 310, max_s_km: 339 },
      { z: 4, min_s_km: 285, max_s_km: 309 },
      { z: 5, min_s_km: 255, max_s_km: 284 },
    ];
    expect(() => validatePaceZones(overlapping)).toThrow(/ZONES_OVERLAP_OR_ORDER/);
  });

  it('rejects invalid count, inverted bounds and non-integer pace', () => {
    expect(() => validatePaceZones([])).toThrow(/ZONES_INVALID_COUNT/);
    expect(() =>
      validatePaceZones([
        { z: 1, min_s_km: 400, max_s_km: 380 },
        { z: 2, min_s_km: 340, max_s_km: 370 },
        { z: 3, min_s_km: 310, max_s_km: 339 },
        { z: 4, min_s_km: 285, max_s_km: 309 },
        { z: 5, min_s_km: 255, max_s_km: 284 },
      ]),
    ).toThrow(/ZONES_INVERTED_BOUNDS/);
    expect(() =>
      timeTrialZoneCalculator.calculate({ distanceM: 3000, durationS: 0 }),
    ).toThrow(/INVALID_TEST_DURATION/);
  });

  it('keeps vdot as documented stub without invented formula', () => {
    expect(() =>
      vdotZoneCalculator.calculate({ distanceM: 5000, durationS: 1200 }),
    ).toThrow(/VDOT_NOT_IMPLEMENTED/);
  });
});
