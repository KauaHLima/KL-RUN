'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { isAppError } from '@/lib/errors';
import { confirmPaceZoneSet, recordFitnessTest } from './service';

const testSchema = z.object({
  athleteId: z.string().uuid(),
  kind: z.enum(['3k', '5k', '10k']),
  testedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  distanceM: z.number().int().positive(),
  durationS: z.number().int().positive(),
});

const zoneSchema = z.object({
  z: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  min_s_km: z.number().int().positive(),
  max_s_km: z.number().int().positive(),
});

const confirmZonesSchema = z.object({
  athleteId: z.string().uuid(),
  validFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  method: z.enum(['time_trial', 'manual']),
  testId: z.string().uuid().optional(),
  zones: z.array(zoneSchema).length(5),
});

export type CoachActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; code: string; message: string };

function mapError(error: unknown): CoachActionResult {
  if (isAppError(error)) return { ok: false, code: error.code, message: error.message };
  return { ok: false, code: 'INTERNAL_ERROR', message: 'Erro inesperado ao salvar.' };
}

export async function recordFitnessTestAction(
  raw: unknown,
): Promise<CoachActionResult<{ id: string }>> {
  const parsed = testSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, code: 'VALIDATION_ERROR', message: 'Verifique os dados do teste.' };
  }
  try {
    const data = await recordFitnessTest(parsed.data);
    revalidatePath(`/atletas/${parsed.data.athleteId}`);
    return { ok: true, data };
  } catch (error) {
    return mapError(error);
  }
}

export async function confirmPaceZoneSetAction(
  raw: unknown,
): Promise<CoachActionResult<{ id: string }>> {
  const parsed = confirmZonesSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, code: 'VALIDATION_ERROR', message: 'Informe as 5 zonas válidas.' };
  }
  try {
    const data = await confirmPaceZoneSet(parsed.data);
    revalidatePath(`/atletas/${parsed.data.athleteId}`);
    return { ok: true, data };
  } catch (error) {
    return mapError(error);
  }
}
