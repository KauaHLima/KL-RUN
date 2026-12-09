import { z } from 'zod';

const zoneSchema = z.number().int().min(1).max(5);

export const workoutDurationTypeSchema = z.enum(['time', 'distance', 'open']);
export const workoutTargetTypeSchema = z.enum(['none', 'zone', 'pace']);

export type WorkoutDurationType = z.infer<typeof workoutDurationTypeSchema>;
export type WorkoutTargetType = z.infer<typeof workoutTargetTypeSchema>;

export const workoutLeafStepSchema = z
  .object({
    id: z.string().min(1).max(64).optional(),
    kind: z.enum(['warmup', 'work', 'recovery', 'cooldown']),
    label: z.string().trim().min(1).max(80).optional(),
    duration_type: workoutDurationTypeSchema.optional(),
    distance_m: z.number().int().positive().nullable().optional(),
    duration_s: z.number().int().positive().nullable().optional(),
    target_type: workoutTargetTypeSchema.optional(),
    /** Campo legado (retrocompatível com treinos antigos) */
    zone: zoneSchema.optional(),
    target_zone: zoneSchema.nullable().optional(),
    target_pace_s_per_km: z.number().int().min(120).max(1200).nullable().optional(),
  })
  .superRefine((step, ctx) => {
    const inferredDurationType: WorkoutDurationType | undefined =
      step.duration_type ??
      (step.distance_m != null ? 'distance' : step.duration_s != null ? 'time' : undefined);

    if (inferredDurationType === 'distance' && (step.distance_m == null || step.distance_m <= 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Informe uma distância válida em metros.',
        path: ['distance_m'],
      });
    } else if (
      inferredDurationType === 'time' &&
      (step.duration_s == null || step.duration_s <= 0)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Informe uma duração válida em segundos.',
        path: ['duration_s'],
      });
    } else if (inferredDurationType === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Cada passo do treino deve informar distance_m, duration_s ou modo livre.',
      });
    }

    const inferredTargetType: WorkoutTargetType =
      step.target_type ??
      (step.target_pace_s_per_km != null
        ? 'pace'
        : step.target_zone != null || step.zone != null
          ? 'zone'
          : 'none');

    if (inferredTargetType === 'zone' && step.target_zone == null && step.zone == null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Selecione uma zona de 1 a 5.',
        path: ['target_zone'],
      });
    }

    if (inferredTargetType === 'pace' && step.target_pace_s_per_km == null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Informe o ritmo alvo em segundos por km.',
        path: ['target_pace_s_per_km'],
      });
    }
  });

/**
 * Permite exatamente um nível de aninhamento: steps internos só aceitam passos folha (sem repeat dentro de repeat).
 */
export const workoutRepeatStepSchema = z.object({
  id: z.string().min(1).max(64).optional(),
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

export function resolveStepDurationType(step: WorkoutLeafStep): WorkoutDurationType {
  if (step.duration_type) return step.duration_type;
  if (step.distance_m != null) return 'distance';
  if (step.duration_s != null) return 'time';
  return 'open';
}

export function resolveStepTargetType(step: WorkoutLeafStep): WorkoutTargetType {
  if (step.target_type) return step.target_type;
  if (step.target_pace_s_per_km != null) return 'pace';
  if (step.target_zone != null || step.zone != null) return 'zone';
  return 'none';
}

export function resolveStepZone(step: WorkoutLeafStep): number | null {
  if (resolveStepTargetType(step) !== 'zone') return null;
  return step.target_zone ?? step.zone ?? null;
}

export function parseWorkoutStructure(raw: unknown): WorkoutStructureV1 {
  return workoutStructureV1Schema.parse(raw);
}
