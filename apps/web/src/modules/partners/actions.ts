'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { isAppError } from '@/lib/errors';
import { createPartner, createProfessional } from './service';

const partnerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  category: z.string().trim().min(2).max(60),
  couponCode: z.string().trim().min(2).max(40),
  partnerUrl: z.string().url().nullable().optional(),
  description: z.string().max(240).nullable().optional(),
});

const professionalSchema = z.object({
  name: z.string().trim().min(2).max(100),
  specialty: z.string().trim().min(2).max(80),
  contactUrl: z.string().url().nullable().optional(),
  city: z.string().max(80).nullable().optional(),
});

export type PartnerActionResult =
  | { ok: true }
  | { ok: false; code: string; message: string };

export async function createPartnerAction(raw: unknown): Promise<PartnerActionResult> {
  const parsed = partnerSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, code: 'VALIDATION_ERROR', message: 'Verifique os dados do cupom.' };
  try {
    await createPartner(parsed.data);
    revalidatePath('/parceiros');
    revalidatePath('/comunidade');
    return { ok: true };
  } catch (error) {
    if (isAppError(error)) return { ok: false, code: error.code, message: error.message };
    return { ok: false, code: 'INTERNAL_ERROR', message: 'Erro ao salvar parceiro.' };
  }
}

export async function createProfessionalAction(raw: unknown): Promise<PartnerActionResult> {
  const parsed = professionalSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, code: 'VALIDATION_ERROR', message: 'Verifique os dados do profissional.' };
  try {
    await createProfessional(parsed.data);
    revalidatePath('/parceiros');
    revalidatePath('/comunidade');
    return { ok: true };
  } catch (error) {
    if (isAppError(error)) return { ok: false, code: error.code, message: error.message };
    return { ok: false, code: 'INTERNAL_ERROR', message: 'Erro ao salvar profissional.' };
  }
}
