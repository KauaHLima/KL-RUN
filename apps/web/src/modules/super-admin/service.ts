import { ConflictError, ForbiddenError, ValidationError } from '@/lib/errors';
import { getEnv } from '@/lib/env';
import { createLogger } from '@/lib/logger';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export type BillingStatus = 'trial' | 'active' | 'past_due' | 'read_only';

export interface SuperAdminOrgSummary {
  id: string;
  name: string;
  slug: string;
  plan: string;
  billingStatus: BillingStatus;
  activeAthletes: number;
  completedWorkouts: number;
}

async function assertSuperAdmin(): Promise<{ userId: string }> {
  const env = getEnv();
  const allowedEmails = (env.SUPER_ADMIN_EMAILS ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  if (allowedEmails.length === 0) {
    throw new ForbiddenError('Acesso de super admin desabilitado.');
  }

  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  const email = authData.user?.email?.toLowerCase();

  if (!authData.user || !email || !allowedEmails.includes(email)) {
    throw new ForbiddenError('Acesso restrito ao super admin.');
  }

  return { userId: authData.user.id };
}

export async function getSuperAdminOverview(): Promise<{
  totalActiveAthletes: number;
  totalCompletedWorkouts: number;
  organizations: SuperAdminOrgSummary[];
}> {
  await assertSuperAdmin();
  const admin = createSupabaseAdminClient();

  const [{ data: orgs }, { data: memberships }, { data: doneWorkouts }] = await Promise.all([
    admin.from('organizations').select('id, name, slug, plan, billing_status').order('created_at', { ascending: false }),
    admin.from('memberships').select('org_id').eq('role', 'athlete').eq('status', 'active'),
    admin.from('workouts').select('org_id').eq('status', 'done'),
  ]);

  const athletesByOrg = new Map<string, number>();
  for (const m of memberships ?? []) {
    const id = String(m.org_id);
    athletesByOrg.set(id, (athletesByOrg.get(id) ?? 0) + 1);
  }

  const doneByOrg = new Map<string, number>();
  for (const w of doneWorkouts ?? []) {
    const id = String(w.org_id);
    doneByOrg.set(id, (doneByOrg.get(id) ?? 0) + 1);
  }

  const organizations: SuperAdminOrgSummary[] = (orgs ?? []).map((o) => {
    const id = String(o.id);
    return {
      id,
      name: String(o.name),
      slug: String(o.slug),
      plan: String(o.plan),
      billingStatus: o.billing_status as BillingStatus,
      activeAthletes: athletesByOrg.get(id) ?? 0,
      completedWorkouts: doneByOrg.get(id) ?? 0,
    };
  });

  return {
    totalActiveAthletes: (memberships ?? []).length,
    totalCompletedWorkouts: (doneWorkouts ?? []).length,
    organizations,
  };
}

export async function superAdminCreateOrganization(input: {
  name: string;
  slug: string;
  plan: string;
}) {
  const { userId } = await assertSuperAdmin();
  const admin = createSupabaseAdminClient();

  const { data, error } = await admin
    .from('organizations')
    .insert({
      name: input.name.trim(),
      slug: input.slug.trim().toLowerCase(),
      plan: input.plan.trim(),
      billing_status: 'trial',
    })
    .select('id')
    .single();

  if (error) {
    if (error.code === '23505') throw new ConflictError('Já existe uma assessoria com este slug.');
    throw new ValidationError('Não foi possível criar a assessoria.');
  }

  await admin.from('audit_logs').insert({
    org_id: data.id,
    actor_id: userId,
    action: 'super_admin_create_org',
    entity: 'organizations',
    entity_id: data.id,
  });

  createLogger().info('super_admin.org.created', { orgId: data.id });
  return { id: String(data.id) };
}

export async function superAdminUpdateBillingStatus(input: {
  orgId: string;
  billingStatus: BillingStatus;
}) {
  const { userId } = await assertSuperAdmin();
  const admin = createSupabaseAdminClient();

  const { error } = await admin
    .from('organizations')
    .update({ billing_status: input.billingStatus })
    .eq('id', input.orgId);

  if (error) throw new ValidationError('Não foi possível alterar o billing_status.');

  await admin.from('audit_logs').insert({
    org_id: input.orgId,
    actor_id: userId,
    action: `super_admin_billing_${input.billingStatus}`,
    entity: 'organizations',
    entity_id: input.orgId,
  });

  createLogger().info('super_admin.billing.updated', {
    orgId: input.orgId,
    billingStatus: input.billingStatus,
  });
  return { ok: true as const };
}
