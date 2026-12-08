import { cache } from 'react';
import { PRIVACY_RADIUS_LIMITS } from '@/domain/athlete/anamnesis';
import type { OrgRole } from '@/domain/auth/roles';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export { resolveRoleHome } from './routing';

export interface ServerSessionMembership {
  orgId: string;
  role: OrgRole;
  orgName: string;
  billingStatus: string;
  plan: string;
}

export interface ServerSession {
  user: {
    id: string;
    email: string | null;
  };
  profile: {
    fullName: string;
    timezone: string;
    privacyRadiusM: number;
  };
  membership: ServerSessionMembership | null;
}

const ROLE_PRIORITY: Record<OrgRole, number> = {
  owner: 0,
  coach: 1,
  athlete: 2,
  guardian: 3,
};

export const getServerSession = cache(async (): Promise<ServerSession | null> => {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: authData } = await supabase.auth.getUser();
    const user = authData.user;
    if (!user) return null;

    const [{ data: profile }, { data: memberships }] = await Promise.all([
      supabase
        .from('profiles')
        .select('full_name, timezone, privacy_radius_m')
        .eq('id', user.id)
        .maybeSingle(),
      supabase
        .from('memberships')
        .select('org_id, role, organizations:org_id(name, billing_status, plan)')
        .eq('user_id', user.id)
        .eq('status', 'active'),
    ]);

    const sorted = [...(memberships ?? [])].sort((a, b) => {
      const ra = ROLE_PRIORITY[a.role as OrgRole] ?? 99;
      const rb = ROLE_PRIORITY[b.role as OrgRole] ?? 99;
      return ra - rb;
    });

    const primary = sorted[0];
    let membership: ServerSessionMembership | null = null;
    if (primary) {
      const orgRaw = Array.isArray(primary.organizations)
        ? primary.organizations[0]
        : primary.organizations;
      const org =
        orgRaw && typeof orgRaw === 'object'
          ? (orgRaw as { name?: unknown; billing_status?: unknown; plan?: unknown })
          : null;

      membership = {
        orgId: String(primary.org_id),
        role: primary.role as OrgRole,
        orgName: org?.name ? String(org.name) : 'Assessoria',
        billingStatus: org?.billing_status ? String(org.billing_status) : 'active',
        plan: org?.plan ? String(org.plan) : 'starter',
      };
    }

    const meta = user.user_metadata ?? {};
    const fallbackName =
      (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
      (typeof meta.name === 'string' && meta.name.trim()) ||
      user.email?.split('@')[0] ||
      'Usuário';

    return {
      user: {
        id: user.id,
        email: user.email ?? null,
      },
      profile: {
        fullName: profile?.full_name ? String(profile.full_name) : fallbackName,
        timezone: profile?.timezone ? String(profile.timezone) : 'America/Sao_Paulo',
        privacyRadiusM: Number(profile?.privacy_radius_m ?? PRIVACY_RADIUS_LIMITS.defaultM),
      },
      membership,
    };
  } catch {
    return null;
  }
});
