import { z } from 'zod';
import {
  evaluateBillingTransition,
  type AsaasWebhookEventType,
  type OrgBillingStatus,
} from '@/domain/billing/subscription';
import { createLogger } from '@/lib/logger';

export const asaasWebhookPayloadSchema = z.object({
  id: z.string().min(1),
  event: z.enum([
    'PAYMENT_CONFIRMED',
    'PAYMENT_RECEIVED',
    'PAYMENT_OVERDUE',
    'SUBSCRIPTION_DELETED',
    'PAYMENT_DELETED',
  ]),
  payment: z
    .object({
      subscription: z.string().min(1).optional(),
      dueDate: z.string().optional(),
    })
    .optional(),
  subscription: z
    .object({
      id: z.string().min(1).optional(),
    })
    .optional(),
});

export interface AsaasWebhookGateway {
  verifyToken(headerToken: string | null): boolean;
  recordEventOnce(eventId: string): Promise<'inserted' | 'duplicate'>;
  findSubscriptionByExternalId(
    asaasSubscriptionId: string,
  ): Promise<{ orgId: string; graceUntil: Date | null } | null>;
  updateOrgBillingStatus(input: {
    orgId: string;
    asaasSubscriptionId: string;
    nextStatus: OrgBillingStatus;
    graceUntil: Date | null;
  }): Promise<void>;
}

export type WebhookProcessResult =
  | { status: 200; body: { ok: true; duplicate?: boolean; nextStatus?: OrgBillingStatus } }
  | { status: 400 | 401 | 404; body: { ok: false; code: string } };

export async function processAsaasWebhook(input: {
  headerToken: string | null;
  rawBody: unknown;
  graceDays: number;
  now?: Date;
  gateway: AsaasWebhookGateway;
}): Promise<WebhookProcessResult> {
  const logger = createLogger();

  if (!input.gateway.verifyToken(input.headerToken)) {
    logger.warn('webhook.asaas.invalid_token');
    return { status: 401, body: { ok: false, code: 'INVALID_SIGNATURE' } };
  }

  const parsed = asaasWebhookPayloadSchema.safeParse(input.rawBody);
  if (!parsed.success) {
    return { status: 400, body: { ok: false, code: 'INVALID_PAYLOAD' } };
  }

  const eventId = parsed.data.id;
  const subId = parsed.data.payment?.subscription ?? parsed.data.subscription?.id;
  if (!subId) {
    return { status: 400, body: { ok: false, code: 'MISSING_SUBSCRIPTION_ID' } };
  }

  const eventState = await input.gateway.recordEventOnce(eventId);
  if (eventState === 'duplicate') {
    logger.info('webhook.asaas.duplicate', { eventId });
    return { status: 200, body: { ok: true, duplicate: true } };
  }

  const sub = await input.gateway.findSubscriptionByExternalId(subId);
  if (!sub) {
    return { status: 404, body: { ok: false, code: 'SUBSCRIPTION_NOT_FOUND' } };
  }

  const transition = evaluateBillingTransition({
    eventType: parsed.data.event as AsaasWebhookEventType,
    now: input.now ?? new Date(),
    graceDays: input.graceDays,
    currentGraceUntil: sub.graceUntil,
  });

  await input.gateway.updateOrgBillingStatus({
    orgId: sub.orgId,
    asaasSubscriptionId: subId,
    nextStatus: transition.nextStatus,
    graceUntil: transition.graceUntil,
  });

  logger.info('webhook.asaas.processed', {
    orgId: sub.orgId,
    eventId,
    nextStatus: transition.nextStatus,
  });

  return { status: 200, body: { ok: true, nextStatus: transition.nextStatus } };
}
