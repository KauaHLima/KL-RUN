import { NextResponse } from 'next/server';
import { getBillingProvider } from '@/integrations/billing/simulated-provider';
import { getEnv } from '@/lib/env';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { processAsaasWebhook } from '@/modules/billing/webhook';

export async function POST(request: Request) {
  const env = getEnv();
  const provider = getBillingProvider();
  const headerToken = request.headers.get('asaas-access-token');
  const rawBody = await request.json().catch(() => null);

  const admin = createSupabaseAdminClient();

  const result = await processAsaasWebhook({
    headerToken,
    rawBody,
    graceDays: env.BILLING_GRACE_DAYS,
    gateway: {
      verifyToken: (token) => provider.verifyWebhookToken(token),
      async recordEventOnce(eventId) {
        const { error } = await admin.from('webhook_events').insert({
          provider: 'asaas',
          event_id: eventId,
        });
        if (error && error.code === '23505') return 'duplicate';
        if (error) throw new Error('WEBHOOK_EVENT_INSERT_FAILED');
        return 'inserted';
      },
      async findSubscriptionByExternalId(asaasSubscriptionId) {
        const { data } = await admin
          .from('subscriptions')
          .select('org_id, grace_until')
          .eq('asaas_subscription_id', asaasSubscriptionId)
          .maybeSingle();
        if (!data) return null;
        return {
          orgId: String(data.org_id),
          graceUntil: data.grace_until ? new Date(String(data.grace_until)) : null,
        };
      },
      async updateOrgBillingStatus(update) {
        await Promise.all([
          admin
            .from('subscriptions')
            .update({
              status: update.nextStatus,
              grace_until: update.graceUntil ? update.graceUntil.toISOString() : null,
              updated_at: new Date().toISOString(),
            })
            .eq('asaas_subscription_id', update.asaasSubscriptionId),
          admin
            .from('organizations')
            .update({ billing_status: update.nextStatus })
            .eq('id', update.orgId),
        ]);
      },
    },
  });

  return NextResponse.json(result.body, { status: result.status });
}
