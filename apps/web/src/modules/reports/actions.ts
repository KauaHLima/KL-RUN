'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { isAppError } from '@/lib/errors';
import { resolveContentReport, submitContentReport } from './service';

const submitSchema = z.object({
  targetType: z.string().trim().min(2).max(40),
  targetId: z.string().uuid(),
  reason: z.string().trim().min(5).max(500),
});

const resolveSchema = z.object({
  reportId: z.string().uuid(),
  resolution: z.enum(['resolved', 'dismissed']),
});

export type ReportActionResult =
  | { ok: true }
  | { ok: false; code: string; message: string };

export async function submitContentReportAction(raw: unknown): Promise<ReportActionResult> {
  const parsed = submitSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, code: 'VALIDATION_ERROR', message: 'Descreva o motivo da denúncia.' };
  }
  try {
    await submitContentReport(parsed.data);
    revalidatePath('/denuncias');
    return { ok: true };
  } catch (error) {
    if (isAppError(error)) return { ok: false, code: error.code, message: error.message };
    return { ok: false, code: 'INTERNAL_ERROR', message: 'Erro ao enviar denúncia.' };
  }
}

export async function resolveContentReportAction(raw: unknown): Promise<ReportActionResult> {
  const parsed = resolveSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, code: 'VALIDATION_ERROR', message: 'Ação inválida.' };
  try {
    await resolveContentReport(parsed.data);
    revalidatePath('/denuncias');
    return { ok: true };
  } catch (error) {
    if (isAppError(error)) return { ok: false, code: error.code, message: error.message };
    return { ok: false, code: 'INTERNAL_ERROR', message: 'Erro ao atualizar denúncia.' };
  }
}
