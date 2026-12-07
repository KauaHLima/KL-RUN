'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { isAppError } from '@/lib/errors';
import {
  deleteMinorAccountByGuardian,
  setMinorHealthConsent,
  updateMinorSettings,
} from './service';

const settingsSchema = z.object({
  orgId: z.string().uuid(),
  minorId: z.string().uuid(),
  settings: z.object({
    profileVisibility: z.enum(['private', 'org_only']),
    storiesEnabled: z.boolean(),
    couponsEnabled: z.boolean(),
    shareExternal: z.boolean(),
  }),
});

const consentSchema = z.object({
  orgId: z.string().uuid(),
  minorId: z.string().uuid(),
  grant: z.boolean(),
});

const deleteSchema = z.object({
  orgId: z.string().uuid(),
  minorId: z.string().uuid(),
  confirmation: z.string().min(1),
});

export type GuardianActionResult =
  | { ok: true }
  | { ok: false; code: string; message: string };

function mapError(error: unknown): GuardianActionResult {
  if (isAppError(error)) return { ok: false, code: error.code, message: error.message };
  return { ok: false, code: 'INTERNAL_ERROR', message: 'Erro inesperado no painel do responsável.' };
}

export async function updateMinorSettingsAction(raw: unknown): Promise<GuardianActionResult> {
  const parsed = settingsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, code: 'VALIDATION_ERROR', message: 'Configurações inválidas.' };
  try {
    await updateMinorSettings(parsed.data);
    revalidatePath('/responsavel');
    return { ok: true };
  } catch (error) {
    return mapError(error);
  }
}

export async function setMinorHealthConsentAction(raw: unknown): Promise<GuardianActionResult> {
  const parsed = consentSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, code: 'VALIDATION_ERROR', message: 'Requisição inválida.' };
  try {
    await setMinorHealthConsent(parsed.data);
    revalidatePath('/responsavel');
    return { ok: true };
  } catch (error) {
    return mapError(error);
  }
}

export async function deleteMinorAccountAction(raw: unknown): Promise<GuardianActionResult> {
  const parsed = deleteSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, code: 'VALIDATION_ERROR', message: 'Confirmação obrigatória.' };
  try {
    await deleteMinorAccountByGuardian(parsed.data);
    revalidatePath('/responsavel');
    return { ok: true };
  } catch (error) {
    return mapError(error);
  }
}
