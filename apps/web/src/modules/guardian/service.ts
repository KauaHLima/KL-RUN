import {
  assertValidGuardianConsent,
  DEFAULT_MINOR_SETTINGS,
  type MinorProtectiveSettings,
} from '@/domain/minors/protection';
import { ForbiddenError, ValidationError } from '@/lib/errors';
import { createLogger } from '@/lib/logger';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const MINOR_DELETE_CONFIRMATION = 'EXCLUIR CONTA DO MENOR';

export interface GuardianDependentView {
  orgId: string;
  minorId: string;
  minorName: string;
  relation: string;
  verifiedAt: string;
  hasActiveHealthConsent: boolean;
  settings: MinorProtectiveSettings;
  workouts: { id: string; scheduledOn: string; title: string; status: string }[];
  activities: { id: string; startedAt: string; distanceM: number; durationS: number }[];
  feedbacks: { id: string; feeling: number; rpe: number | null; note: string | null; createdAt: string }[];
}

export async function getGuardianDashboard(): Promise<GuardianDependentView[]> {
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) throw new ForbiddenError();

  const { data: links } = await supabase
    .from('guardianships')
    .select('org_id, minor_id, relation, verified_at, profiles:minor_id(full_name)')
    .eq('guardian_id', authData.user.id)
    .not('verified_at', 'is', null);

  const views: GuardianDependentView[] = [];
  for (const link of links ?? []) {
    const orgId = String(link.org_id);
    const minorId = String(link.minor_id);
    const profile = Array.isArray(link.profiles) ? link.profiles[0] : link.profiles;

    const [settingsRes, consentRes, workoutsRes, activitiesRes, feedbacksRes] =
      await Promise.all([
        supabase
          .from('minor_settings')
          .select('profile_visibility, stories_enabled, coupons_enabled, share_external')
          .eq('minor_id', minorId)
          .maybeSingle(),
        supabase
          .from('consents')
          .select('id')
          .eq('org_id', orgId)
          .eq('user_id', minorId)
          .eq('purpose', 'health_data')
          .is('revoked_at', null)
          .limit(1)
          .maybeSingle(),
        supabase
          .from('workouts')
          .select('id, scheduled_on, title, status')
          .eq('org_id', orgId)
          .eq('athlete_id', minorId)
          .order('scheduled_on', { ascending: false })
          .limit(14),
        supabase
          .from('activities')
          .select('id, started_at, distance_m, duration_s')
          .eq('org_id', orgId)
          .eq('athlete_id', minorId)
          .order('started_at', { ascending: false })
          .limit(10),
        supabase
          .from('workout_feedbacks')
          .select('id, feeling, rpe, note, created_at')
          .eq('org_id', orgId)
          .eq('athlete_id', minorId)
          .order('created_at', { ascending: false })
          .limit(10),
      ]);

    const s = settingsRes.data;
    views.push({
      orgId,
      minorId,
      minorName:
        profile && typeof profile === 'object' && 'full_name' in profile
          ? String(profile.full_name)
          : 'Atleta',
      relation: String(link.relation),
      verifiedAt: String(link.verified_at),
      hasActiveHealthConsent: Boolean(consentRes.data),
      settings: s
        ? {
            profileVisibility: s.profile_visibility as MinorProtectiveSettings['profileVisibility'],
            storiesEnabled: Boolean(s.stories_enabled),
            couponsEnabled: Boolean(s.coupons_enabled),
            shareExternal: Boolean(s.share_external),
          }
        : DEFAULT_MINOR_SETTINGS,
      workouts: (workoutsRes.data ?? []).map((w) => ({
        id: String(w.id),
        scheduledOn: String(w.scheduled_on),
        title: String(w.title),
        status: String(w.status),
      })),
      activities: (activitiesRes.data ?? []).map((a) => ({
        id: String(a.id),
        startedAt: String(a.started_at),
        distanceM: Number(a.distance_m),
        durationS: Number(a.duration_s),
      })),
      feedbacks: (feedbacksRes.data ?? []).map((f) => ({
        id: String(f.id),
        feeling: Number(f.feeling),
        rpe: f.rpe !== null ? Number(f.rpe) : null,
        note: f.note ? String(f.note) : null,
        createdAt: String(f.created_at),
      })),
    });
  }

  return views;
}

export async function updateMinorSettings(input: {
  orgId: string;
  minorId: string;
  settings: MinorProtectiveSettings;
}) {
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) throw new ForbiddenError();

  const { error } = await supabase
    .from('minor_settings')
    .update({
      profile_visibility: input.settings.profileVisibility,
      stories_enabled: input.settings.storiesEnabled,
      coupons_enabled: input.settings.couponsEnabled,
      share_external: input.settings.shareExternal,
      updated_by: authData.user.id,
      updated_at: new Date().toISOString(),
    })
    .eq('org_id', input.orgId)
    .eq('minor_id', input.minorId);

  if (error) {
    throw new ForbiddenError('Apenas o responsável verificado pode alterar estas configurações.');
  }
  createLogger().info('guardian.minor_settings.updated', {
    orgId: input.orgId,
    minorId: input.minorId,
  });
}

export async function setMinorHealthConsent(input: {
  orgId: string;
  minorId: string;
  grant: boolean;
}) {
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) throw new ForbiddenError();

  const { data: link } = await supabase
    .from('guardianships')
    .select('verified_at')
    .eq('org_id', input.orgId)
    .eq('minor_id', input.minorId)
    .eq('guardian_id', authData.user.id)
    .maybeSingle();

  assertValidGuardianConsent({
    minorId: input.minorId,
    grantedBy: authData.user.id,
    guardianVerified: Boolean(link?.verified_at),
  });

  if (input.grant) {
    const { error } = await supabase.from('consents').insert({
      org_id: input.orgId,
      user_id: input.minorId,
      purpose: 'health_data',
      version: '2026-12',
      granted_by: authData.user.id,
    });
    if (error) throw new ValidationError('Não foi possível conceder o consentimento.');
  } else {
    const { error } = await supabase
      .from('consents')
      .update({ revoked_at: new Date().toISOString() })
      .eq('org_id', input.orgId)
      .eq('user_id', input.minorId)
      .eq('purpose', 'health_data')
      .is('revoked_at', null);
    if (error) throw new ValidationError('Não foi possível revogar o consentimento.');
  }
}

export async function deleteMinorAccountByGuardian(input: {
  orgId: string;
  minorId: string;
  confirmation: string;
}) {
  if (input.confirmation.trim() !== MINOR_DELETE_CONFIRMATION) {
    throw new ValidationError(`Digite exatamente "${MINOR_DELETE_CONFIRMATION}" para confirmar.`);
  }
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) throw new ForbiddenError();

  const { data: link } = await supabase
    .from('guardianships')
    .select('verified_at')
    .eq('org_id', input.orgId)
    .eq('minor_id', input.minorId)
    .eq('guardian_id', authData.user.id)
    .maybeSingle();

  if (!link?.verified_at) {
    throw new ForbiddenError('Apenas o responsável verificado pode excluir a conta do menor.');
  }

  const admin = createSupabaseAdminClient();
  await admin.from('audit_logs').update({ actor_id: null, ip: null }).eq('actor_id', input.minorId);
  await admin.auth.admin.deleteUser(input.minorId);
  createLogger().info('guardian.minor_account.deleted', { orgId: input.orgId });
}
