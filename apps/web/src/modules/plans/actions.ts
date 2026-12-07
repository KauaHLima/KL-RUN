'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { isAppError } from '@/lib/errors';
import {
  createTrainingPlan,
  duplicateOrCopyPlan,
  publishTrainingPlan,
  saveStructuredWorkout,
} from './service';

const createPlanSchema = z.object({
  name: z.string().trim().min(2).max(120),
  startsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  athleteId: z.string().uuid().nullable(),
  isTemplate: z.boolean(),
});

const saveWorkoutSchema = z.object({
  id: z.string().uuid().optional(),
  planId: z.string().uuid(),
  weekId: z.string().uuid().nullable().optional(),
  scheduledOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  type: z.enum([
    'easy',
    'regenerative',
    'fartlek',
    'interval',
    'tempo',
    'long',
    'race',
    'strength',
    'rest',
  ]),
  title: z.string().trim().min(2).max(120),
  structure: z.unknown(),
  coachNotes: z.string().max(1000).nullable().optional(),
});

const publishSchema = z.object({ planId: z.string().uuid() });

const copySchema = z.object({
  sourcePlanId: z.string().uuid(),
  targetAthleteId: z.string().uuid().nullable(),
  newName: z.string().trim().min(2).max(120),
  newStartsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  asTemplate: z.boolean().optional(),
});

export type PlanActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; code: string; message: string };

function mapError(error: unknown): PlanActionResult {
  if (isAppError(error)) return { ok: false, code: error.code, message: error.message };
  return { ok: false, code: 'INTERNAL_ERROR', message: 'Erro inesperado na planilha.' };
}

export async function createTrainingPlanAction(
  raw: unknown,
): Promise<PlanActionResult<{ planId: string }>> {
  const parsed = createPlanSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, code: 'VALIDATION_ERROR', message: 'Verifique nome e datas do plano.' };
  }
  try {
    const { plan } = await createTrainingPlan(parsed.data);
    revalidatePath('/planilhas');
    return { ok: true, data: { planId: plan.id } };
  } catch (error) {
    return mapError(error);
  }
}

export async function saveStructuredWorkoutAction(
  raw: unknown,
): Promise<PlanActionResult<{ workoutId: string; requiresRepublish: boolean }>> {
  const parsed = saveWorkoutSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, code: 'VALIDATION_ERROR', message: 'Verifique os campos do treino.' };
  }
  try {
    const result = await saveStructuredWorkout(parsed.data);
    revalidatePath(`/planilhas/${parsed.data.planId}`);
    return {
      ok: true,
      data: { workoutId: result.workout.id, requiresRepublish: result.requiresRepublish },
    };
  } catch (error) {
    return mapError(error);
  }
}

export async function publishTrainingPlanAction(
  raw: unknown,
): Promise<PlanActionResult<{ planId: string }>> {
  const parsed = publishSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, code: 'VALIDATION_ERROR', message: 'Planilha inválida.' };
  }
  try {
    const result = await publishTrainingPlan(parsed.data);
    revalidatePath(`/planilhas/${parsed.data.planId}`);
    revalidatePath('/planilhas');
    return { ok: true, data: { planId: result.planId } };
  } catch (error) {
    return mapError(error);
  }
}

export async function duplicateOrCopyPlanAction(
  raw: unknown,
): Promise<PlanActionResult<{ planId: string; copiedWorkouts: number }>> {
  const parsed = copySchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, code: 'VALIDATION_ERROR', message: 'Verifique os dados da cópia.' };
  }
  try {
    const result = await duplicateOrCopyPlan(parsed.data);
    revalidatePath('/planilhas');
    return {
      ok: true,
      data: { planId: result.plan.id, copiedWorkouts: result.copiedWorkouts },
    };
  } catch (error) {
    return mapError(error);
  }
}
