'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { isAppError } from '@/lib/errors';
import {
  confirmActivityWorkoutLink,
  createManualActivity,
  requestActivityUploadUrl,
} from './service';

const manualSchema = z.object({
  startedAtIso: z.string().min(10),
  distanceM: z.number().int().positive(),
  durationS: z.number().int().positive(),
  avgHr: z.number().int().min(30).max(240).nullable().optional(),
});

const uploadSchema = z.object({
  fileKind: z.enum(['fit', 'gpx']),
  sizeBytes: z.number().int().positive(),
});

const linkSchema = z.object({
  activityId: z.string().uuid(),
  workoutId: z.string().uuid(),
  nextStatus: z.enum(['done', 'partial']),
});

export type ActivityActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; code: string; message: string };

function mapError(error: unknown): ActivityActionResult {
  if (isAppError(error)) return { ok: false, code: error.code, message: error.message };
  return { ok: false, code: 'INTERNAL_ERROR', message: 'Erro inesperado ao registrar atividade.' };
}

export async function createManualActivityAction(raw: unknown): Promise<
  ActivityActionResult<{
    activityId: string;
    avgPaceSecPerKm: number | null;
    suggestedWorkoutId: string | null;
  }>
> {
  const parsed = manualSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, code: 'VALIDATION_ERROR', message: 'Verifique data, distância e tempo.' };
  }
  try {
    const data = await createManualActivity(parsed.data);
    revalidatePath('/hoje');
    revalidatePath('/semana');
    return { ok: true, data };
  } catch (error) {
    return mapError(error);
  }
}

export async function requestActivityUploadUrlAction(raw: unknown): Promise<
  ActivityActionResult<{ storagePath: string; signedUrl: string; token: string }>
> {
  const parsed = uploadSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, code: 'VALIDATION_ERROR', message: 'Arquivo inválido (use .fit ou .gpx até 20 MB).' };
  }
  try {
    const data = await requestActivityUploadUrl(parsed.data);
    return { ok: true, data };
  } catch (error) {
    return mapError(error);
  }
}

export async function confirmActivityWorkoutLinkAction(
  raw: unknown,
): Promise<ActivityActionResult<{ status: string }>> {
  const parsed = linkSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, code: 'VALIDATION_ERROR', message: 'Dados de vínculo inválidos.' };
  }
  try {
    const res = await confirmActivityWorkoutLink(parsed.data);
    revalidatePath('/hoje');
    revalidatePath('/semana');
    return { ok: true, data: { status: res.status } };
  } catch (error) {
    return mapError(error);
  }
}
