'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { isAppError } from '@/lib/errors';
import { disconnectGarmin, sendWorkoutToGarmin } from './service';

export type GarminActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; code: string; message: string };

export async function disconnectGarminAction(): Promise<GarminActionResult> {
  try {
    await disconnectGarmin();
    revalidatePath('/perfil');
    return { ok: true };
  } catch (error) {
    if (isAppError(error)) return { ok: false, code: error.code, message: error.message };
    return { ok: false, code: 'INTERNAL_ERROR', message: 'Erro ao desconectar Garmin.' };
  }
}

export async function sendWorkoutToGarminAction(
  raw: unknown,
): Promise<GarminActionResult<{ garminWorkoutId: string }>> {
  const parsed = z.object({ workoutId: z.string().uuid() }).safeParse(raw);
  if (!parsed.success) {
    return { ok: false, code: 'VALIDATION_ERROR', message: 'Treino inválido.' };
  }
  try {
    const data = await sendWorkoutToGarmin(parsed.data.workoutId);
    revalidatePath('/hoje');
    return { ok: true, data };
  } catch (error) {
    if (isAppError(error)) return { ok: false, code: error.code, message: error.message };
    return { ok: false, code: 'INTERNAL_ERROR', message: 'Não foi possível enviar o treino para o Garmin.' };
  }
}
