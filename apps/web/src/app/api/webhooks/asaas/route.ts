import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

function verifyWebhookToken(headerToken: string | null): boolean {
  const expected = process.env.ASAAS_WEBHOOK_TOKEN?.trim();
  if (!expected || !headerToken) return false;
  const a = Buffer.from(headerToken);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

interface AsaasWebhookPayload {
  id?: string;
  event?: string;
  payment?: {
    id?: string;
    subscription?: string;
    dueDate?: string;
  };
  subscription?: {
    id?: string;
  };
}

function computeNextPeriodEnd(dueDate?: string, cycle?: string): string {
  const base = dueDate ? new Date(`${dueDate.slice(0, 10)}T23:59:59Z`) : new Date();
  const validBase = Number.isNaN(base.getTime()) ? new Date() : base;
  const days = cycle === 'yearly' ? 365 : 30;
  return new Date(validBase.getTime() + days * 86_400_000).toISOString();
}

export async function POST(request: Request) {
  const headerToken = request.headers.get('asaas-access-token');
  if (!verifyWebhookToken(headerToken)) {
    return NextResponse.json({ error: 'Token de webhook inválido.' }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as AsaasWebhookPayload | null;
  const event = body?.event;
  if (!event) {
    return NextResponse.json({ error: 'Payload inválido.' }, { status: 400 });
  }

  const subscriptionId = body.payment?.subscription ?? body.subscription?.id ?? null;
  const eventId = body.id ?? `${event}:${body.payment?.id ?? subscriptionId ?? Date.now()}`;

  const admin = createSupabaseAdminClient();

  // Idempotência via PK/unique em webhook_events
  const { error: idempError } = await admin.from('webhook_events').insert({
    provider: 'asaas',
    event_id: eventId,
  });
  if (idempError?.code === '23505') {
    return NextResponse.json({ ok: true, duplicate: true }, { status: 200 });
  }
  if (idempError) {
    return NextResponse.json({ error: 'Falha ao registrar idempotência.' }, { status: 500 });
  }

  if (!subscriptionId) {
    return NextResponse.json({ ok: true, ignored: true }, { status: 200 });
  }

  const { data: sub } = await admin
    .from('subscriptions')
    .select('org_id, plan, billing_cycle')
    .eq('asaas_subscription_id', subscriptionId)
    .maybeSingle();

  if (!sub) {
    return NextResponse.json({ ok: true, ignored: true }, { status: 200 });
  }

  const orgId = String(sub.org_id);
  const subPlan = String(sub.plan ?? 'pro');
  const nowIso = new Date().toISOString();

  if (event === 'PAYMENT_CONFIRMED' || event === 'PAYMENT_RECEIVED') {
    const periodEnd = computeNextPeriodEnd(
      body.payment?.dueDate,
      sub.billing_cycle ? String(sub.billing_cycle) : 'monthly',
    );
    await Promise.all([
      admin
        .from('subscriptions')
        .update({
          status: 'active',
          current_period_end: periodEnd,
          grace_until: null,
          updated_at: nowIso,
        })
        .eq('asaas_subscription_id', subscriptionId),
      admin
        .from('organizations')
        .update({ plan: subPlan, billing_status: 'active' })
        .eq('id', orgId),
    ]);
  } else if (event === 'PAYMENT_OVERDUE') {
    await Promise.all([
      admin
        .from('subscriptions')
        .update({ status: 'past_due', updated_at: nowIso })
        .eq('asaas_subscription_id', subscriptionId),
      admin
        .from('organizations')
        .update({ billing_status: 'past_due' })
        .eq('id', orgId),
    ]);
  } else if (event === 'SUBSCRIPTION_DELETED') {
    await Promise.all([
      admin
        .from('subscriptions')
        .update({ status: 'canceled', updated_at: nowIso })
        .eq('asaas_subscription_id', subscriptionId),
      admin
        .from('organizations')
        .update({ billing_status: 'read_only' })
        .eq('id', orgId),
    ]);
  }

  return NextResponse.json({ ok: true }, { status: 200 });
}
