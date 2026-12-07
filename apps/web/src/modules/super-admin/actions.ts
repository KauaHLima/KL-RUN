'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { isAppError } from '@/lib/errors';
import {
  superAdminCreateOrganization,
  superAdminUpdateBillingStatus,
} from './service';

const createOrgSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/),
  plan: z.enum(['trial', 'starter', 'pro']).default('trial'),
});

const billingSchema = z.object({
  orgId: z.string().uuid(),
  billingStatus: z.enum(['trial', 'active', 'past_due', 'read_only']),
});

export type SuperAdminActionResult =
  | { ok: true }
  | { ok: false; code: string; message: string };

function mapError(error: unknown): SuperAdminActionResult {
  if (isAppError(error)) return { ok: false, code: error.code, message: error.message };
  return { ok: false, code: 'INTERNAL_ERROR', message: 'Erro inesperado no super admin.' };
}

export async function superAdminCreateOrgAction(raw: unknown): Promise<SuperAdminActionResult> {
  const parsed = createOrgSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, code: 'VALIDATION_ERROR', message: 'Verifique nome, slug e plano.' };
  }
  try {
    await superAdminCreateOrganization(parsed.data);
    revalidatePath('/super-admin');
    return { ok: true };
  } catch (error) {
    return mapError(error);
  }
}

export async function superAdminUpdateBillingAction(
  raw: unknown,
): Promise<SuperAdminActionResult> {
  const parsed = billingSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, code: 'VALIDATION_ERROR', message: 'Status de cobrança inválido.' };
  }
  try {
    await superAdminUpdateBillingStatus(parsed.data);
    revalidatePath('/super-admin');
    return { ok: true };
  } catch (error) {
    return mapError(error);
  }
}
