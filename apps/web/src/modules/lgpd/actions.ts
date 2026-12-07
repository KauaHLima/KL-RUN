'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { isAppError } from '@/lib/errors';
import { deleteMyAccount, exportMyData } from './service';

export type LgpdActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; code: string; message: string };

export async function exportMyDataAction(): Promise<LgpdActionResult<Record<string, unknown>>> {
  try {
    const data = await exportMyData();
    return { ok: true, data };
  } catch (error) {
    if (isAppError(error)) return { ok: false, code: error.code, message: error.message };
    return { ok: false, code: 'INTERNAL_ERROR', message: 'Não foi possível exportar seus dados.' };
  }
}

export async function deleteMyAccountAction(raw: unknown): Promise<LgpdActionResult> {
  const parsed = z.object({ confirmation: z.string().min(1) }).safeParse(raw);
  if (!parsed.success) {
    return { ok: false, code: 'VALIDATION_ERROR', message: 'Confirmação obrigatória.' };
  }
  try {
    await deleteMyAccount(parsed.data.confirmation);
  } catch (error) {
    if (isAppError(error)) return { ok: false, code: error.code, message: error.message };
    return { ok: false, code: 'INTERNAL_ERROR', message: 'Erro ao excluir conta.' };
  }
  redirect('/login');
}
