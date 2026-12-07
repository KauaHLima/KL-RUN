import {
  getPlanPriceCents,
  isPaymentMethodAllowed,
  type BillingCycle,
  type BillingPlanId,
  type OrgBillingStatus,
  type PaymentMethod,
} from '@/domain/billing/subscription';
import type { BillingInvoice } from '@/integrations/billing/port';
import { getBillingProvider } from '@/integrations/billing/simulated-provider';
import { getEnv } from '@/lib/env';
import { ForbiddenError, ValidationError } from '@/lib/errors';
import { createLogger } from '@/lib/logger';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export interface OrgBillingOverview {
  orgId: string;
  orgName: string;
  billingStatus: OrgBillingStatus;
  plan: string;
  paymentMethod: PaymentMethod | null;
  graceUntil: string | null;
  pixAutomaticEnabled: boolean;
  providerMode: 'asaas' | 'simulated';
  invoices: BillingInvoice[];
}

async function getOwnerOrgContext() {
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user || !authData.user.email) throw new ForbiddenError();

  const { data: membership } = await supabase
    .from('memberships')
    .select('org_id')
    .eq('user_id', authData.user.id)
    .eq('role', 'owner')
    .eq('status', 'active')
    .limit(1)
    .maybeSingle();

  if (!membership) throw new ForbiddenError('Apenas o dono da assessoria acessa a cobrança.');
  const orgId = String(membership.org_id);

  const { data: org } = await supabase
    .from('organizations')
    .select('id, name, plan, billing_status')
    .eq('id', orgId)
    .single();

  if (!org) throw new ForbiddenError();
  return {
    supabase,
    ownerEmail: authData.user.email,
    orgId,
    orgName: String(org.name),
    plan: String(org.plan),
    billingStatus: org.billing_status as OrgBillingStatus,
  };
}

export async function getOrgBillingOverview(): Promise<OrgBillingOverview> {
  const ctx = await getOwnerOrgContext();
  const env = getEnv();
  const provider = getBillingProvider();

  const { data: sub } = await ctx.supabase
    .from('subscriptions')
    .select('plan, payment_method, status, asaas_subscription_id, grace_until')
    .eq('org_id', ctx.orgId)
    .maybeSingle();

  const invoices = sub?.asaas_subscription_id
    ? await provider.listInvoices(String(sub.asaas_subscription_id)).catch(() => [])
    : [];

  return {
    orgId: ctx.orgId,
    orgName: ctx.orgName,
    billingStatus: ctx.billingStatus,
    plan: String(sub?.plan ?? ctx.plan),
    paymentMethod: sub?.payment_method ? (sub.payment_method as PaymentMethod) : null,
    graceUntil: sub?.grace_until ? String(sub.grace_until) : null,
    pixAutomaticEnabled: env.ASAAS_PIX_AUTOMATIC_ENABLED,
    providerMode: provider.mode,
    invoices,
  };
}

export async function subscribeOrganization(input: {
  plan: BillingPlanId;
  cycle: BillingCycle;
  paymentMethod: PaymentMethod;
}) {
  const ctx = await getOwnerOrgContext();
  const env = getEnv();

  if (!isPaymentMethodAllowed(input.paymentMethod, env.ASAAS_PIX_AUTOMATIC_ENABLED)) {
    throw new ValidationError(
      'Pix Automático requer habilitação após CNPJ com 6+ meses. Escolha Pix, boleto ou cartão.',
    );
  }

  const provider = getBillingProvider();
  const valueCents = getPlanPriceCents(input.plan, input.cycle);

  const created = await provider.createSubscription({
    orgId: ctx.orgId,
    orgName: ctx.orgName,
    ownerEmail: ctx.ownerEmail,
    plan: input.plan,
    cycle: input.cycle,
    paymentMethod: input.paymentMethod,
    valueCents,
  });

  const admin = createSupabaseAdminClient();
  const { error } = await admin.from('subscriptions').upsert(
    {
      org_id: ctx.orgId,
      plan: input.plan,
      billing_cycle: input.cycle,
      payment_method: input.paymentMethod,
      status: ctx.billingStatus === 'active' ? 'active' : 'trial',
      asaas_customer_id: created.customerId,
      asaas_subscription_id: created.subscriptionId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'org_id' },
  );

  if (error) {
    throw new ValidationError('Não foi possível registrar a assinatura.');
  }

  createLogger().info('billing.subscription.created', {
    orgId: ctx.orgId,
    plan: input.plan,
    providerMode: provider.mode,
  });

  return {
    subscriptionId: created.subscriptionId,
    paymentUrl: created.paymentUrl,
    nextDueDate: created.nextDueDate,
  };
}
