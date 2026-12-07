import { ForbiddenError, ValidationError } from '@/lib/errors';
import { createLogger } from '@/lib/logger';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const DELETE_CONFIRMATION_PHRASE = 'EXCLUIR MINHA CONTA';
const SIGNED_URL_TTL_S = 120;

export async function exportMyData() {
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) throw new ForbiddenError();

  const userId = authData.user.id;
  const { data: membership } = await supabase
    .from('memberships')
    .select('org_id')
    .eq('user_id', userId)
    .limit(1)
    .maybeSingle();
  const orgId = membership?.org_id ? String(membership.org_id) : null;

  const [profileRes, consentsRes, goalsRes, activitiesRes, feedbacksRes, anamnesisRes] =
    await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
      supabase.from('consents').select('*').eq('user_id', userId),
      supabase.from('goals').select('*').eq('athlete_id', userId),
      supabase.from('activities').select('*').eq('athlete_id', userId),
      supabase.from('workout_feedbacks').select('*').eq('athlete_id', userId),
      orgId
        ? supabase.rpc('read_anamnesis', { p_org_id: orgId, p_athlete_id: userId })
        : Promise.resolve({ data: null }),
    ]);

  const activities = await Promise.all(
    (activitiesRes.data ?? []).map(async (act) => {
      let signedFileUrl: string | null = null;
      if (act.raw_file_path) {
        const { data: signed } = await supabase.storage
          .from('activity-files')
          .createSignedUrl(String(act.raw_file_path), SIGNED_URL_TTL_S);
        signedFileUrl = signed?.signedUrl ?? null;
      }
      return { ...act, signedFileUrl };
    }),
  );

  const feedbacks = await Promise.all(
    (feedbacksRes.data ?? []).map(async (fb) => {
      let signedPhotoUrl: string | null = null;
      if (fb.photo_path) {
        const { data: signed } = await supabase.storage
          .from('feedback-photos')
          .createSignedUrl(String(fb.photo_path), SIGNED_URL_TTL_S);
        signedPhotoUrl = signed?.signedUrl ?? null;
      }
      return { ...fb, signedPhotoUrl };
    }),
  );

  if (orgId) {
    await supabase.rpc('log_self_lgpd_event', {
      p_org_id: orgId,
      p_action: 'export_data',
    });
  }

  createLogger().info('lgpd.export_data.completed', { orgId, userId });

  return {
    exportedAt: new Date().toISOString(),
    profile: profileRes.data ?? null,
    consents: consentsRes.data ?? [],
    anamnesis: anamnesisRes.data ?? null,
    goals: goalsRes.data ?? [],
    activities,
    feedbacks,
  };
}

export async function deleteMyAccount(confirmation: string) {
  if (confirmation.trim() !== DELETE_CONFIRMATION_PHRASE) {
    throw new ValidationError(`Digite exatamente "${DELETE_CONFIRMATION_PHRASE}" para confirmar.`);
  }

  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) throw new ForbiddenError();

  const userId = authData.user.id;
  const [{ data: membership }, { data: acts }, { data: fbs }] = await Promise.all([
    supabase.from('memberships').select('org_id').eq('user_id', userId).limit(1).maybeSingle(),
    supabase.from('activities').select('raw_file_path').eq('athlete_id', userId),
    supabase.from('workout_feedbacks').select('photo_path').eq('athlete_id', userId),
  ]);

  const orgId = membership?.org_id ? String(membership.org_id) : null;
  if (orgId) {
    await supabase.rpc('log_self_lgpd_event', {
      p_org_id: orgId,
      p_action: 'delete_account',
    });
  }

  const admin = createSupabaseAdminClient();

  const activityPaths = (acts ?? [])
    .map((a) => (a.raw_file_path ? String(a.raw_file_path) : null))
    .filter((p): p is string => Boolean(p));
  if (activityPaths.length > 0) {
    await admin.storage.from('activity-files').remove(activityPaths);
  }

  const photoPaths = (fbs ?? [])
    .map((f) => (f.photo_path ? String(f.photo_path) : null))
    .filter((p): p is string => Boolean(p));
  if (photoPaths.length > 0) {
    await admin.storage.from('feedback-photos').remove(photoPaths);
  }

  // Anonimiza audit_logs mantendo trilha sem identificador pessoal
  await admin.from('audit_logs').update({ actor_id: null, ip: null }).eq('actor_id', userId);

  // Exclui auth.users -> cascata apaga profiles, memberships, anamneses, activities, feedbacks, etc.
  const { error: deleteErr } = await admin.auth.admin.deleteUser(userId);
  if (deleteErr) {
    throw new ValidationError('Não foi possível concluir a exclusão da conta.');
  }

  await supabase.auth.signOut();
  createLogger().info('lgpd.delete_account.completed', { orgId });
  return { ok: true as const };
}
