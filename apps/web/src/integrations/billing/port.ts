import type {
  BillingCycle,
  BillingPlanId,
  PaymentMethod,
} from '@/domain/billing/subscription';

export interface BillingInvoice {
  readonly id: string;
  readonly status: string;
  readonly valueCents: number;
  readonly dueDate: string;
  readonly invoiceUrl: string | null;
}

export interface CreateSubscriptionInput {
  readonly orgId: string;
  readonly orgName: string;
  readonly ownerEmail: string;
  readonly plan: BillingPlanId;
  readonly cycle: BillingCycle;
  readonly paymentMethod: PaymentMethod;
  readonly valueCents: number;
}

export interface CreatedSubscriptionResult {
  readonly customerId: string;
  readonly subscriptionId: string;
  readonly nextDueDate: string;
  readonly paymentUrl: string | null;
}

export interface BillingProvider {
  readonly mode: 'asaas' | 'simulated';
  createSubscription(input: CreateSubscriptionInput): Promise<CreatedSubscriptionResult>;
  listInvoices(subscriptionId: string): Promise<BillingInvoice[]>;
  verifyWebhookToken(headerToken: string | null): boolean;
}
