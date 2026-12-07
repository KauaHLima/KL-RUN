import crypto from 'node:crypto';
import type { PaymentMethod } from '@/domain/billing/subscription';
import { getEnv } from '@/lib/env';
import type {
  BillingInvoice,
  BillingProvider,
  CreateSubscriptionInput,
  CreatedSubscriptionResult,
} from './port';

function mapAsaasBillingType(method: PaymentMethod): string {
  switch (method) {
    case 'boleto':
      return 'BOLETO';
    case 'credit_card':
      return 'CREDIT_CARD';
    case 'pix':
    case 'pix_automatic':
      return 'PIX';
  }
}

export function verifyTimingSafeToken(
  provided: string | null,
  expected: string | undefined,
): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function createAsaasBillingProvider(): BillingProvider {
  const env = getEnv();
  const baseUrl = env.ASAAS_BASE_URL.replace(/\/$/, '');
  const apiKey = env.ASAAS_API_KEY ?? '';

  async function asaasFetch<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        access_token: apiKey,
        ...(init?.headers ?? {}),
      },
    });
    if (!res.ok) {
      throw new Error(`ASAAS_HTTP_${res.status}`);
    }
    return (await res.json()) as T;
  }

  return {
    mode: 'asaas',

    async createSubscription(
      input: CreateSubscriptionInput,
    ): Promise<CreatedSubscriptionResult> {
      const customer = await asaasFetch<{ id: string }>('/customers', {
        method: 'POST',
        body: JSON.stringify({
          name: input.orgName,
          email: input.ownerEmail,
          externalReference: input.orgId,
        }),
      });

      const nextDueDate = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
      const subscription = await asaasFetch<{ id: string; nextDueDate?: string }>(
        '/subscriptions',
        {
          method: 'POST',
          body: JSON.stringify({
            customer: customer.id,
            billingType: mapAsaasBillingType(input.paymentMethod),
            value: Number((input.valueCents / 100).toFixed(2)),
            cycle: input.cycle === 'yearly' ? 'YEARLY' : 'MONTHLY',
            nextDueDate,
            description: `Cadência — Plano ${input.plan}`,
            externalReference: input.orgId,
          }),
        },
      );

      const payments = await asaasFetch<{
        data?: Array<{ invoiceUrl?: string }>;
      }>(`/subscriptions/${subscription.id}/payments?limit=1`);

      return {
        customerId: customer.id,
        subscriptionId: subscription.id,
        nextDueDate: subscription.nextDueDate ?? nextDueDate,
        paymentUrl: payments.data?.[0]?.invoiceUrl ?? null,
      };
    },

    async listInvoices(subscriptionId: string): Promise<BillingInvoice[]> {
      const res = await asaasFetch<{
        data?: Array<{
          id: string;
          status: string;
          value: number;
          dueDate: string;
          invoiceUrl?: string;
        }>;
      }>(`/subscriptions/${subscriptionId}/payments?limit=12`);

      return (res.data ?? []).map((p) => ({
        id: String(p.id),
        status: String(p.status),
        valueCents: Math.round(Number(p.value) * 100),
        dueDate: String(p.dueDate),
        invoiceUrl: p.invoiceUrl ?? null,
      }));
    },

    verifyWebhookToken(headerToken: string | null): boolean {
      return verifyTimingSafeToken(headerToken, env.ASAAS_WEBHOOK_TOKEN);
    },
  };
}
