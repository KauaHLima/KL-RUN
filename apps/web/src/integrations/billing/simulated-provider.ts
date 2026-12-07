import crypto from 'node:crypto';
import { getEnv } from '@/lib/env';
import { createAsaasBillingProvider, verifyTimingSafeToken } from './asaas-provider';
import type { BillingProvider } from './port';

export function createSimulatedBillingProvider(
  expectedWebhookToken = 'simulated-webhook-token',
): BillingProvider {
  return {
    mode: 'simulated',

    async createSubscription(input) {
      const nextDueDate = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
      return {
        customerId: `cus_sim_${input.orgId.slice(0, 8)}`,
        subscriptionId: `sub_sim_${crypto.randomUUID().slice(0, 12)}`,
        nextDueDate,
        paymentUrl: null,
      };
    },

    async listInvoices(subscriptionId) {
      return [
        {
          id: `pay_sim_${subscriptionId.slice(-6)}`,
          status: 'PENDING',
          valueCents: 9900,
          dueDate: new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10),
          invoiceUrl: null,
        },
      ];
    },

    verifyWebhookToken(headerToken) {
      return verifyTimingSafeToken(headerToken, expectedWebhookToken);
    },
  };
}

export function getBillingProvider(): BillingProvider {
  const env = getEnv();
  if (env.ASAAS_API_KEY) {
    return createAsaasBillingProvider();
  }
  return createSimulatedBillingProvider(env.ASAAS_WEBHOOK_TOKEN ?? 'simulated-webhook-token');
}
