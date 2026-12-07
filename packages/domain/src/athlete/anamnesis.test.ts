import { describe, expect, it } from 'vitest';
import {
  anamnesisAnswersSchema,
  computeRaceCountdownDays,
  isValidPrivacyRadiusM,
  nextAnamnesisVersion,
} from './anamnesis';

describe('athlete anamnesis & settings domain', () => {
  it('increments anamnesis versions monotonically', () => {
    expect(nextAnamnesisVersion(null)).toBe(1);
    expect(nextAnamnesisVersion(0)).toBe(1);
    expect(nextAnamnesisVersion(1)).toBe(2);
    expect(nextAnamnesisVersion(4)).toBe(5);
  });

  it('validates 5-step anamnesis answers with Zod', () => {
    const parsed = anamnesisAnswersSchema.safeParse({
      goal: 'Completar 10 km abaixo de 50 min',
      runningHistory: 'Corro há 1 ano, 3x por semana',
      practiceTimeMonths: 12,
      availableMinutesPerSession: 60,
      healthAndHabits: 'Sem lesões recentes, sono regular de 7h',
    });
    expect(parsed.success).toBe(true);

    const invalid = anamnesisAnswersSchema.safeParse({
      goal: '',
      runningHistory: '',
      practiceTimeMonths: -1,
      availableMinutesPerSession: 5,
      healthAndHabits: '',
    });
    expect(invalid.success).toBe(false);
  });

  it('enforces safe privacy_radius_m limits and computes race countdown', () => {
    expect(isValidPrivacyRadiusM(300)).toBe(true);
    expect(isValidPrivacyRadiusM(100)).toBe(true);
    expect(isValidPrivacyRadiusM(2000)).toBe(true);
    expect(isValidPrivacyRadiusM(50)).toBe(false);
    expect(isValidPrivacyRadiusM(5000)).toBe(false);

    expect(computeRaceCountdownDays('2026-12-20', '2026-12-07')).toBe(13);
    expect(computeRaceCountdownDays('2026-12-07', '2026-12-07')).toBe(0);
    expect(computeRaceCountdownDays('2026-12-01', '2026-12-07')).toBe(-6);
  });
});
