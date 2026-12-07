import { describe, expect, it } from 'vitest';
import { calculateAgeYears, evaluateAdultRegistration } from './age';

describe('age domain (MINORS_ENABLED=false)', () => {
  it('calculates exact age around 18th birthday', () => {
    expect(calculateAgeYears('2008-12-08', '2026-12-07')).toBe(17);
    expect(calculateAgeYears('2008-12-07', '2026-12-07')).toBe(18);
    expect(calculateAgeYears('1990-02-28', '2026-12-07')).toBe(36);
  });

  it('rejects invalid or future dates', () => {
    expect(calculateAgeYears('2026-02-30', '2026-12-07')).toBeNull();
    expect(calculateAgeYears('2027-01-01', '2026-12-07')).toBeNull();
    expect(calculateAgeYears('invalid', '2026-12-07')).toBeNull();
  });

  it('blocks under-18 when minorsEnabled is false', () => {
    expect(evaluateAdultRegistration('2009-01-01', '2026-12-07', false)).toEqual({
      allowed: false,
      reason: 'MINORS_DISABLED',
    });
    expect(evaluateAdultRegistration('2008-12-07', '2026-12-07', false)).toEqual({
      allowed: true,
      age: 18,
    });
  });

  it('returns INVALID_BIRTH_DATE for malformed date', () => {
    expect(evaluateAdultRegistration('not-a-date', '2026-12-07', false)).toEqual({
      allowed: false,
      reason: 'INVALID_BIRTH_DATE',
    });
  });
});
