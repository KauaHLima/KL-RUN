'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { isAppError } from '@/lib/errors';
import { subscribeOrganization } from './service';

const subscribeSchema = z.object({
  plan: z.enum(['starter', 'pro']),
  cycle: z.enum(['monthly', 'yearly']),
  paymentMethod: z.enum(['boleto', 'pix', 'credit_card', 'pix_automatic']),
});

export type BillingActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; code: string; message: string };

export async function subscribeOrganizationAction(raw: unknown): Promise<
  BillingActionResult<{
    subscriptionId: string;
    paymentUrl: string | null;
    nextDueDate: string;
  }>
> {
  const parsed = subscribeSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, code: 'VALIDATION_ERROR', message: 'Selecione plano, ciclo e pagamento.' };
  }
  try {
    const data = await subscribeOrganization(parsed.data);
    revalidatePath('/cobranca');
    return { ok: true, data };
  } catch (error) {
    if (isAppError(error)) return { ok: false, code: error.code, message: error.message };
    return { ok: false, code: 'INTERNAL_ERROR', message: 'Erro ao gerar cobrança.' };
  }
}
