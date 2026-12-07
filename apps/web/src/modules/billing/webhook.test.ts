import { describe, expect, it } from 'vitest';
import type { OrgBillingStatus } from '@/domain/billing/subscription';
import { createSimulatedBillingProvider } from '@/integrations/billing/simulated-provider';
import { processAsaasWebhook, type AsaasWebhookGateway } from './webhook';

function createMockWebhookGateway(secret = 'valid-token') {
  const provider = createSimulatedBillingProvider(secret);
  const events = new Set<string>();
  const subs = new Map<
    string,
    { orgId: string; status: OrgBillingStatus; graceUntil: Date | null }
  >([['sub_123', { orgId: 'org-1', status: 'active', graceUntil: null }]]);
  let updates = 0;

  const gateway: AsaasWebhookGateway = {
    verifyToken: (token) => provider.verifyWebhookToken(token),
    async recordEventOnce(eventId) {
      if (events.has(eventId)) return 'duplicate';
      events.add(eventId);
      return 'inserted';
    },
    async findSubscriptionByExternalId(subId) {
      const s = subs.get(subId);
      return s ? { orgId: s.orgId, graceUntil: s.graceUntil } : null;
    },
    async updateOrgBillingStatus(input) {
      updates += 1;
      subs.set(input.asaasSubscriptionId, {
        orgId: input.orgId,
        status: input.nextStatus,
        graceUntil: input.graceUntil,
      });
    },
  };

  return { gateway, subs, getUpdates: () => updates };
}

describe('Asaas webhook idempotency, signature and grace period', () => {
  it('rejects invalid webhook token with 401', async () => {
    const { gateway, getUpdates } = createMockWebhookGateway('expected-secret');
    const res = await processAsaasWebhook({
      headerToken: 'wrong-secret',
      rawBody: { id: 'evt-1', event: 'PAYMENT_CONFIRMED', payment: { subscription: 'sub_123' } },
      graceDays: 7,
      gateway,
    });
    expect(res.status).toBe(401);
    expect(getUpdates()).toBe(0);
  });

  it('ignores duplicate webhook event_id idempotently', async () => {
    const { gateway, getUpdates } = createMockWebhookGateway('valid-token');
    const body = { id: 'evt-dup', event: 'PAYMENT_OVERDUE', payment: { subscription: 'sub_123' } };

    const first = await processAsaasWebhook({
      headerToken: 'valid-token',
      rawBody: body,
      graceDays: 7,
      now: new Date('2026-12-01T10:00:00Z'),
      gateway,
    });
    expect(first.status).toBe(200);
    expect(getUpdates()).toBe(1);

    const second = await processAsaasWebhook({
      headerToken: 'valid-token',
      rawBody: body,
      graceDays: 7,
      now: new Date('2026-12-01T10:05:00Z'),
      gateway,
    });
    expect(second).toEqual({ status: 200, body: { ok: true, duplicate: true } });
    expect(getUpdates()).toBe(1);
  });

  it('transitions active -> past_due -> read_only respecting grace period', async () => {
    const { gateway, subs } = createMockWebhookGateway('valid-token');

    // Dia 0: atraso -> past_due com carência de 7 dias
    await processAsaasWebhook({
      headerToken: 'valid-token',
      rawBody: { id: 'evt-overdue-1', event: 'PAYMENT_OVERDUE', payment: { subscription: 'sub_123' } },
      graceDays: 7,
      now: new Date('2026-12-01T10:00:00Z'),
      gateway,
    });
    expect(subs.get('sub_123')?.status).toBe('past_due');

    // Dia 8: novo evento após carência -> read_only
    await processAsaasWebhook({
      headerToken: 'valid-token',
      rawBody: { id: 'evt-overdue-2', event: 'PAYMENT_OVERDUE', payment: { subscription: 'sub_123' } },
      graceDays: 7,
      now: new Date('2026-12-09T10:00:00Z'),
      gateway,
    });
    expect(subs.get('sub_123')?.status).toBe('read_only');
  });
});
