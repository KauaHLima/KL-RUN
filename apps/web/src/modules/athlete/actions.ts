'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { anamnesisAnswersSchema } from '@/domain/athlete/anamnesis';
import { isAppError } from '@/lib/errors';
import {
  setHealthConsent,
  signOutAthlete,
  submitAnamnesisVersion,
  updateAthleteProfile,
  upsertGoal,
} from './service';

const goalSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(120),
  raceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  distanceM: z.number().int().positive(),
  targetTimeS: z.number().int().positive().nullable().optional(),
});

const profileSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  timezone: z.string().min(3).max(64),
  privacyRadiusM: z.number().int(),
});

const consentSchema = z.object({ grant: z.boolean() });

export type AthleteActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; code: string; message: string };

function mapError(error: unknown): AthleteActionResult {
  if (isAppError(error)) return { ok: false, code: error.code, message: error.message };
  return { ok: false, code: 'INTERNAL_ERROR', message: 'Erro inesperado. Tente novamente.' };
}

export async function submitAnamnesisAction(
  raw: unknown,
): Promise<AthleteActionResult<{ version: number }>> {
  const parsed = anamnesisAnswersSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, code: 'VALIDATION_ERROR', message: 'Preencha todas as etapas da anamnese.' };
  }
  try {
    const data = await submitAnamnesisVersion(parsed.data);
    revalidatePath('/perfil');
    revalidatePath('/perfil/anamnese');
    revalidatePath('/hoje');
    return { ok: true, data };
  } catch (error) {
    return mapError(error);
  }
}

export async function upsertGoalAction(raw: unknown): Promise<AthleteActionResult> {
  const parsed = goalSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, code: 'VALIDATION_ERROR', message: 'Verifique os dados da prova.' };
  }
  try {
    await upsertGoal(parsed.data);
    revalidatePath('/perfil');
    revalidatePath('/hoje');
    return { ok: true };
  } catch (error) {
    return mapError(error);
  }
}

export async function updateAthleteProfileAction(raw: unknown): Promise<AthleteActionResult> {
  const parsed = profileSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, code: 'VALIDATION_ERROR', message: 'Verifique nome, fuso e raio de privacidade.' };
  }
  try {
    await updateAthleteProfile(parsed.data);
    revalidatePath('/perfil');
    return { ok: true };
  } catch (error) {
    return mapError(error);
  }
}

export async function toggleHealthConsentAction(raw: unknown): Promise<AthleteActionResult> {
  const parsed = consentSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, code: 'VALIDATION_ERROR', message: 'Requisição inválida.' };
  }
  try {
    await setHealthConsent(parsed.data.grant);
    revalidatePath('/perfil');
    return { ok: true };
  } catch (error) {
    return mapError(error);
  }
}

export async function signOutAthleteAction(): Promise<void> {
  await signOutAthlete();
  redirect('/login');
}
