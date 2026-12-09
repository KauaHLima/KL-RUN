import { z } from 'zod';

export const PRIVACY_RADIUS_LIMITS = {
  minM: 100,
  maxM: 2000,
  defaultM: 300,
} as const;

export const anamnesisAnswersSchema = z.object({
  goal: z.string().trim().min(2).max(200),
  runningHistory: z.string().trim().min(2).max(400),
  practiceTimeMonths: z.number().int().min(0).max(600),
  practiceTimeValue: z.number().int().min(0).max(600).optional(),
  practiceTimeUnit: z.enum(['months', 'years']).optional(),
  availableMinutesPerSession: z.number().int().min(15).max(300),
  availableDays: z.array(z.string()).max(7).optional(),
  sleepHours: z.string().max(40).optional(),
  sleepQuality: z.string().max(40).optional(),
  workRoutine: z.string().max(80).optional(),
  injuriesNotes: z.string().max(600).optional(),
  healthAndHabits: z.string().trim().min(2).max(600),
});

export type AnamnesisAnswers = z.infer<typeof anamnesisAnswersSchema>;

export function nextAnamnesisVersion(latestVersion: number | null): number {
  if (latestVersion === null || !Number.isInteger(latestVersion) || latestVersion < 0) {
    return 1;
  }
  return latestVersion + 1;
}

export function isValidPrivacyRadiusM(radiusM: number): boolean {
  return (
    Number.isInteger(radiusM) &&
    radiusM >= PRIVACY_RADIUS_LIMITS.minM &&
    radiusM <= PRIVACY_RADIUS_LIMITS.maxM
  );
}

export function computeRaceCountdownDays(raceDateIso: string, todayIso: string): number {
  const [ry, rm, rd] = raceDateIso.split('-').map(Number);
  const [ty, tm, td] = todayIso.split('-').map(Number);
  const raceUtc = Date.UTC(ry ?? 1970, (rm ?? 1) - 1, rd ?? 1);
  const todayUtc = Date.UTC(ty ?? 1970, (tm ?? 1) - 1, td ?? 1);
  return Math.round((raceUtc - todayUtc) / 86_400_000);
}
