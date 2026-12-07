import { z } from 'zod';

const zoneSchema = z.number().int().min(1).max(5);

export const workoutLeafStepSchema = z
  .object({
    kind: z.enum(['warmup', 'work', 'recovery', 'cooldown']),
    label: z.string().trim().min(1).max(80).optional(),
    distance_m: z.number().int().positive().optional(),
    duration_s: z.number().int().positive().optional(),
    zone: zoneSchema,
  })
  .refine(
    (step) => step.distance_m !== undefined || step.duration_s !== undefined,
    'Cada passo do treino deve informar distance_m ou duration_s.',
  );

/**
 * Permite exatamente um nível de aninhamento: steps internos só aceitam passos folha (sem repeat dentro de repeat).
 */
export const workoutRepeatStepSchema = z.object({
  kind: z.literal('repeat'),
  label: z.string().trim().min(1).max(80).optional(),
  times: z.number().int().min(1),
  steps: z.array(workoutLeafStepSchema).min(1),
});

export const workoutTopLevelStepSchema = z.discriminatedUnion('kind', [
  workoutLeafStepSchema,
  workoutRepeatStepSchema,
]);

export const workoutStructureV1Schema = z.object({
  version: z.literal(1),
  steps: z.array(workoutTopLevelStepSchema).min(1),
  drills: z.array(z.string().trim().min(1).max(80)).optional(),
});

export type WorkoutLeafStep = z.infer<typeof workoutLeafStepSchema>;
export type WorkoutRepeatStep = z.infer<typeof workoutRepeatStepSchema>;
export type WorkoutTopLevelStep = z.infer<typeof workoutTopLevelStepSchema>;
export type WorkoutStructureV1 = z.infer<typeof workoutStructureV1Schema>;

export function parseWorkoutStructure(raw: unknown): WorkoutStructureV1 {
  return workoutStructureV1Schema.parse(raw);
}
