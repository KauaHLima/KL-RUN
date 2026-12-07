import { describe, expect, it } from 'vitest';
import {
  calculatePaceSecPerKm,
  formatPaceSecPerKm,
  isNonNegativeInt,
} from './units';

describe('units', () => {
  it('validates non-negative integers', () => {
    expect(isNonNegativeInt(0)).toBe(true);
    expect(isNonNegativeInt(5000)).toBe(true);
    expect(isNonNegativeInt(-1)).toBe(false);
    expect(isNonNegativeInt(4.5)).toBe(false);
  });

  it('calculates integer pace in s/km', () => {
    expect(calculatePaceSecPerKm(10000, 2700)).toBe(270);
    expect(calculatePaceSecPerKm(5000, 1253)).toBe(251);
  });

  it('returns null for zero or invalid distance/duration', () => {
    expect(calculatePaceSecPerKm(0, 1200)).toBeNull();
    expect(calculatePaceSecPerKm(5000, 0)).toBeNull();
    expect(calculatePaceSecPerKm(-1000, 300)).toBeNull();
    expect(calculatePaceSecPerKm(1000.5, 300)).toBeNull();
  });

  it('formats pace as mm:ss/km', () => {
    expect(formatPaceSecPerKm(275)).toBe('04:35/km');
    expect(formatPaceSecPerKm(300)).toBe('05:00/km');
    expect(formatPaceSecPerKm(0)).toBe('--:--/km');
    expect(formatPaceSecPerKm(-10)).toBe('--:--/km');
  });
});
