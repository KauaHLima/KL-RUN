export type BillingPlanId = 'starter' | 'pro';
export type BillingCycle = 'monthly' | 'yearly';
export type PaymentMethod = 'boleto' | 'pix' | 'credit_card' | 'pix_automatic';
export type OrgBillingStatus = 'trial' | 'active' | 'past_due' | 'read_only';

export interface BillingPlanSpec {
  readonly id: BillingPlanId;
  readonly label: string;
  readonly monthlyPriceCents: number;
  readonly yearlyPriceCents: number;
  readonly maxAthletes: number;
}

/** Valores em centavos inteiros (nunca float para dinheiro). */
export const BILLING_PLANS: readonly BillingPlanSpec[] = [
  {
    id: 'starter',
    label: 'Assessoria Starter',
    monthlyPriceCents: 9900,
    yearlyPriceCents: 99000,
    maxAthletes: 30,
  },
  {
    id: 'pro',
    label: 'Assessoria Pro',
    monthlyPriceCents: 19900,
    yearlyPriceCents: 199000,
    maxAthletes: 120,
  },
];

export function getPlanPriceCents(planId: BillingPlanId, cycle: BillingCycle): number {
  const plan = BILLING_PLANS.find((p) => p.id === planId);
  if (!plan) throw new Error('UNKNOWN_PLAN');
  return cycle === 'yearly' ? plan.yearlyPriceCents : plan.monthlyPriceCents;
}

export function formatCentsPtBr(cents: number): string {
  const value = (cents / 100).toFixed(2).replace('.', ',');
  return `R$ ${value}`;
}

export function isPaymentMethodAllowed(
  method: PaymentMethod,
  pixAutomaticEnabled: boolean,
): boolean {
  if (method === 'pix_automatic') return pixAutomaticEnabled;
  return true;
}

export type AsaasWebhookEventType =
  | 'PAYMENT_CONFIRMED'
  | 'PAYMENT_RECEIVED'
  | 'PAYMENT_OVERDUE'
  | 'SUBSCRIPTION_DELETED'
  | 'PAYMENT_DELETED';

export interface BillingTransitionResult {
  readonly nextStatus: OrgBillingStatus;
  readonly graceUntil: Date | null;
}

export function evaluateBillingTransition(input: {
  eventType: AsaasWebhookEventType;
  now: Date;
  graceDays: number;
  currentGraceUntil: Date | null;
}): BillingTransitionResult {
  const { eventType, now, graceDays, currentGraceUntil } = input;

  if (eventType === 'PAYMENT_CONFIRMED' || eventType === 'PAYMENT_RECEIVED') {
    return { nextStatus: 'active', graceUntil: null };
  }

  if (eventType === 'SUBSCRIPTION_DELETED' || eventType === 'PAYMENT_DELETED') {
    return { nextStatus: 'read_only', graceUntil: null };
  }

  // PAYMENT_OVERDUE: aplica carência configurável antes de entrar em read_only
  if (graceDays <= 0) {
    return { nextStatus: 'read_only', graceUntil: null };
  }

  const deadline =
    currentGraceUntil ?? new Date(now.getTime() + graceDays * 86_400_000);

  if (now.getTime() > deadline.getTime()) {
    return { nextStatus: 'read_only', graceUntil: deadline };
  }

  return { nextStatus: 'past_due', graceUntil: deadline };
}

export function resolveEffectiveBillingStatus(input: {
  status: OrgBillingStatus;
  graceUntil: Date | null;
  now: Date;
}): OrgBillingStatus {
  if (
    input.status === 'past_due' &&
    input.graceUntil &&
    input.now.getTime() > input.graceUntil.getTime()
  ) {
    return 'read_only';
  }
  return input.status;
}
