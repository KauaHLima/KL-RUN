'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { isAppError } from '@/lib/errors';
import {
  getAthleteQuickPreview,
  upsertAthletePersonalRecord,
  upsertAthleteProfileGoal,
  type AthleteQuickPreview,
} from './service';

const pbSchema = z.object({
  distanceKey: z.enum(['5K', '10K', '21.1K', '42.2K']),
  durationS: z.number().int().min(300).max(86400),
  achievedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const goalSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(120),
  raceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  distanceM: z.number().int().min(400).max(250000),
  targetTimeS: z.number().int().positive().max(86400).nullable().optional(),
});

export type ProfileActionResult =
  | { ok: true }
  | { ok: false; message: string };

function mapError(error: unknown): ProfileActionResult {
  if (isAppError(error)) return { ok: false, message: error.message };
  return { ok: false, message: 'Erro inesperado ao salvar no perfil.' };
}

export async function upsertPersonalRecordAction(
  raw: unknown,
): Promise<ProfileActionResult> {
  const parsed = pbSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, message: 'Informe distância, tempo válido e data do recorde.' };
  }
  try {
    await upsertAthletePersonalRecord(parsed.data);
    revalidatePath('/perfil');
    revalidatePath('/progresso');
    return { ok: true };
  } catch (error) {
    return mapError(error);
  }
}

export async function getAthleteQuickPreviewAction(
  athleteId: string,
): Promise<{ ok: true; data: AthleteQuickPreview } | { ok: false; message: string }> {
  const parsed = z.string().uuid().safeParse(athleteId);
  if (!parsed.success) {
    return { ok: false, message: 'Atleta inválido.' };
  }
  try {
    const data = await getAthleteQuickPreview(parsed.data);
    return { ok: true, data };
  } catch (error) {
    return mapError(error) as { ok: false; message: string };
  }
}

export async function upsertProfileGoalAction(
  raw: unknown,
): Promise<ProfileActionResult> {
  const parsed = goalSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, message: 'Verifique nome, data e distância da prova.' };
  }
  try {
    await upsertAthleteProfileGoal(parsed.data);
    revalidatePath('/perfil');
    revalidatePath('/hoje');
    revalidatePath('/configuracoes/perfil');
    return { ok: true };
  } catch (error) {
    return mapError(error);
  }
}
