import { z } from 'zod';

export const manualActivityRequestSchema = z.object({
  startedAtIso: z.string().min(10),
  distanceM: z.number().int().positive(),
  durationS: z.number().int().positive(),
  avgHr: z.number().int().min(30).max(240).nullable().optional(),
});

export const workoutFeedbackRequestSchema = z.object({
  workoutId: z.string().uuid(),
  feeling: z.number().int().min(1).max(6),
  rpe: z.number().int().min(1).max(10).nullable().optional(),
  note: z.string().max(1000).nullable().optional(),
  photoPath: z.string().max(300).nullable().optional(),
});

export const expoPushTokenRequestSchema = z.object({
  expoPushToken: z.string().regex(/^ExponentPushToken\[.+\]$/),
});

export type ManualActivityRequest = z.infer<typeof manualActivityRequestSchema>;
export type WorkoutFeedbackRequest = z.infer<typeof workoutFeedbackRequestSchema>;
export type ExpoPushTokenRequest = z.infer<typeof expoPushTokenRequestSchema>;
