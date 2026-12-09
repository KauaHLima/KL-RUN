import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getPlanPriceCents } from '@/domain/billing/subscription';
import {
  createCustomer,
  createSubscription,
  getSubscriptionPayments,
} from '@/lib/asaas';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const subscribeBodySchema = z.object({
  orgId: z.string().uuid(),
  plan: z.enum(['starter', 'pro']).default('pro'),
  billingCycle: z.enum(['monthly', 'yearly']).default('monthly'),
  cpfCnpj: z.string().trim().optional(),
  name: z.string().trim().min(2).max(120).optional(),
});

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  const user = authData.user;
  if (!user) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  const rawBody = await request.json().catch(() => null);
  const parsed = subscribeBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dados inválidos para assinatura.' }, { status: 400 });
  }

  const { orgId, plan, billingCycle, cpfCnpj, name } = parsed.data;

  // Confirmar que o usuário autenticado é owner ativo da organização
  const { data: membership } = await supabase
    .from('memberships')
    .select('role')
    .eq('user_id', user.id)
    .eq('org_id', orgId)
    .eq('role', 'owner')
    .eq('status', 'active')
    .maybeSingle();

  if (!membership) {
    return NextResponse.json(
      { error: 'Apenas o dono da assessoria pode gerenciar a assinatura.' },
      { status: 403 },
    );
  }

  try {
    const admin = createSupabaseAdminClient();
    const [{ data: existingSub }, { data: org }] = await Promise.all([
      admin
        .from('subscriptions')
        .select('id, asaas_customer_id, status')
        .eq('org_id', orgId)
        .maybeSingle(),
      admin.from('organizations').select('name').eq('id', orgId).maybeSingle(),
    ]);

    let asaasCustomerId = existingSub?.asaas_customer_id
      ? String(existingSub.asaas_customer_id)
      : null;

    if (!asaasCustomerId) {
      const cleanDoc = (cpfCnpj ?? '').replace(/\D/g, '');
      if (cleanDoc.length !== 11 && cleanDoc.length !== 14) {
        return NextResponse.json(
          { error: 'Informe um CPF (11 dígitos) ou CNPJ (14 dígitos) válido.' },
          { status: 400 },
        );
      }
      const customerName = name?.trim() || (org?.name ? String(org.name) : 'Assessoria KLOOP');
      const customer = await createCustomer({
        name: customerName,
        cpfCnpj: cleanDoc,
        email: user.email ?? undefined,
        externalReference: orgId,
      });
      asaasCustomerId = customer.id;

      await admin.from('subscriptions').upsert(
        {
          org_id: orgId,
          plan,
          billing_cycle: billingCycle,
          payment_method: 'pix',
          status: existingSub?.status ? String(existingSub.status) : 'trial',
          asaas_customer_id: asaasCustomerId,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'org_id' },
      );
    }

    const priceCents = getPlanPriceCents(plan, billingCycle);
    const nextDueDate = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
    const subscription = await createSubscription({
      customer: asaasCustomerId,
      value: Number((priceCents / 100).toFixed(2)),
      nextDueDate,
      cycle: billingCycle === 'yearly' ? 'YEARLY' : 'MONTHLY',
      description: `KLOOP ${plan.toUpperCase()} (${billingCycle === 'yearly' ? 'Anual' : 'Mensal'})`,
      externalReference: orgId,
    });

    await admin.from('subscriptions').upsert(
      {
        org_id: orgId,
        plan,
        billing_cycle: billingCycle,
        payment_method: 'pix',
        status: existingSub?.status === 'active' ? 'active' : 'trial',
        asaas_customer_id: asaasCustomerId,
        asaas_subscription_id: subscription.id,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'org_id' },
    );

    const payments = await getSubscriptionPayments(subscription.id);
    const invoiceUrl = payments.data.find((p) => Boolean(p.invoiceUrl))?.invoiceUrl ?? null;

    if (!invoiceUrl) {
      return NextResponse.json(
        { error: 'Assinatura criada, mas a fatura ainda não retornou link de pagamento.' },
        { status: 502 },
      );
    }

    return NextResponse.json({ invoiceUrl, subscriptionId: subscription.id });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao criar assinatura no Asaas.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
