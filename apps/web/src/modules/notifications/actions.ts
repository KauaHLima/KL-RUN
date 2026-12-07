'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { isAppError } from '@/lib/errors';
import {
  markNotificationRead,
  savePushSubscription,
  updateNotificationPreferences,
} from './service';

const pushSubSchema = z.object({
  endpoint: z.string().url(),
  p256dh: z.string().min(10),
  auth: z.string().min(10),
});

const prefsSchema = z.object({
  quietHoursStart: z.number().int().min(0).max(23),
  quietHoursEnd: z.number().int().min(0).max(23),
  workoutPublished: z.boolean(),
  feedbackReplied: z.boolean(),
  dailyReminder: z.boolean(),
});

export type NotifyActionResult =
  | { ok: true }
  | { ok: false; code: string; message: string };

function mapError(error: unknown): NotifyActionResult {
  if (isAppError(error)) return { ok: false, code: error.code, message: error.message };
  return { ok: false, code: 'INTERNAL_ERROR', message: 'Erro inesperado nas notificações.' };
}

export async function markNotificationReadAction(raw: unknown): Promise<NotifyActionResult> {
  const parsed = z.object({ id: z.string().uuid() }).safeParse(raw);
  if (!parsed.success) return { ok: false, code: 'VALIDATION_ERROR', message: 'ID inválido.' };
  try {
    await markNotificationRead(parsed.data.id);
    revalidatePath('/hoje');
    return { ok: true };
  } catch (error) {
    return mapError(error);
  }
}

export async function savePushSubscriptionAction(raw: unknown): Promise<NotifyActionResult> {
  const parsed = pushSubSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, code: 'VALIDATION_ERROR', message: 'Assinatura push inválida.' };
  }
  try {
    await savePushSubscription(parsed.data);
    return { ok: true };
  } catch (error) {
    return mapError(error);
  }
}

export async function updateNotificationPreferencesAction(
  raw: unknown,
): Promise<NotifyActionResult> {
  const parsed = prefsSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, code: 'VALIDATION_ERROR', message: 'Verifique os horários silenciosos.' };
  }
  try {
    await updateNotificationPreferences(parsed.data);
    revalidatePath('/perfil');
    return { ok: true };
  } catch (error) {
    return mapError(error);
  }
}
