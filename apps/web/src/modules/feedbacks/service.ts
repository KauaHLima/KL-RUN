import crypto from 'node:crypto';
import { getServerSession } from '@/lib/auth/session';
import { ForbiddenError, ValidationError } from '@/lib/errors';
import { createLogger } from '@/lib/logger';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB
const SIGNED_READ_TTL_S = 120; // URL assinada curta (2 min)

export interface CoachPendingFeedbackItem {
  id: string;
  workoutId: string;
  workoutTitle: string;
  athleteId: string;
  athleteName: string;
  feeling: number;
  rpe: number | null;
  note: string | null;
  photoUrl: string | null;
  createdAt: string;
  replies: { id: string; body: string; createdAt: string }[];
}

export async function requestFeedbackPhotoUploadUrl(input: {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  sizeBytes: number;
}) {
  if (input.sizeBytes <= 0 || input.sizeBytes > MAX_PHOTO_BYTES) {
    throw new ValidationError('A foto deve ter no máximo 5 MB.');
  }
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) throw new ForbiddenError();

  const { data: m } = await supabase
    .from('memberships')
    .select('org_id')
    .eq('user_id', authData.user.id)
    .eq('status', 'active')
    .limit(1)
    .maybeSingle();
  if (!m) throw new ForbiddenError();

  const ext = input.mimeType === 'image/png' ? 'png' : input.mimeType === 'image/webp' ? 'webp' : 'jpg';
  const storagePath = `${m.org_id}/${authData.user.id}/${crypto.randomUUID()}.${ext}`;
  const { data, error } = await supabase.storage
    .from('feedback-photos')
    .createSignedUploadUrl(storagePath);

  if (error || !data) throw new ValidationError('Não foi possível preparar o envio da foto.');
  return { storagePath, signedUrl: data.signedUrl };
}

export async function submitWorkoutFeedback(input: {
  workoutId: string;
  feeling: number;
  rpe?: number | null;
  note?: string | null;
  photoPath?: string | null;
}) {
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) throw new ForbiddenError();

  const { data: m } = await supabase
    .from('memberships')
    .select('org_id')
    .eq('user_id', authData.user.id)
    .eq('status', 'active')
    .limit(1)
    .maybeSingle();
  if (!m) throw new ForbiddenError();

  const { data, error } = await supabase
    .from('workout_feedbacks')
    .insert({
      org_id: m.org_id,
      workout_id: input.workoutId,
      athlete_id: authData.user.id,
      feeling: input.feeling,
      rpe: input.rpe ?? null,
      note: input.note?.trim() || null,
      photo_path: input.photoPath ?? null,
    })
    .select('id')
    .single();

  if (error || !data) throw new ValidationError('Não foi possível enviar o feedback.');
  createLogger().info('feedback.submitted', { orgId: m.org_id, feedbackId: data.id });
  return { id: String(data.id) };
}

export async function listPendingCoachFeedbacks(): Promise<CoachPendingFeedbackItem[]> {
  const [session, supabase] = await Promise.all([
    getServerSession(),
    createSupabaseServerClient(),
  ]);
  if (
    !session ||
    !session.membership ||
    (session.membership.role !== 'owner' && session.membership.role !== 'coach')
  ) {
    return [];
  }

  const { data: rows } = await supabase
    .from('workout_feedbacks')
    .select(
      'id, workout_id, athlete_id, feeling, rpe, note, photo_path, created_at, coach_read_at, profiles:athlete_id(full_name), workouts:workout_id(title), coach_replies(id, body, created_at)',
    )
    .eq('org_id', session.membership.orgId)
    .is('coach_read_at', null)
    .order('created_at', { ascending: false });

  return Promise.all(
    (rows ?? []).map(async (row): Promise<CoachPendingFeedbackItem> => {
      const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
      const workout = Array.isArray(row.workouts) ? row.workouts[0] : row.workouts;
      let photoUrl: string | null = null;
      if (row.photo_path) {
        const { data: signed } = await supabase.storage
          .from('feedback-photos')
          .createSignedUrl(String(row.photo_path), SIGNED_READ_TTL_S);
        photoUrl = signed?.signedUrl ?? null;
      }

      return {
        id: String(row.id),
        workoutId: String(row.workout_id),
        workoutTitle:
          workout && typeof workout === 'object' && 'title' in workout
            ? String(workout.title)
            : 'Treino',
        athleteId: String(row.athlete_id),
        athleteName:
          profile && typeof profile === 'object' && 'full_name' in profile
            ? String(profile.full_name)
            : 'Atleta',
        feeling: Number(row.feeling),
        rpe: row.rpe !== null ? Number(row.rpe) : null,
        note: row.note ? String(row.note) : null,
        photoUrl,
        createdAt: String(row.created_at),
        replies: Array.isArray(row.coach_replies)
          ? row.coach_replies.map((r) => ({
              id: String(r.id),
              body: String(r.body),
              createdAt: String(r.created_at),
            }))
          : [],
      };
    }),
  );
}

export async function replyToFeedback(input: { feedbackId: string; body: string }) {
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) throw new ForbiddenError();

  const { data: m } = await supabase
    .from('memberships')
    .select('org_id')
    .eq('user_id', authData.user.id)
    .in('role', ['owner', 'coach'])
    .eq('status', 'active')
    .limit(1)
    .maybeSingle();
  if (!m) throw new ForbiddenError();

  const { error: replyErr } = await supabase.from('coach_replies').insert({
    org_id: m.org_id,
    feedback_id: input.feedbackId,
    coach_id: authData.user.id,
    body: input.body.trim(),
  });
  if (replyErr) {
    throw new ForbiddenError('Sem permissão para responder ou assessoria em somente leitura.');
  }

  await supabase
    .from('workout_feedbacks')
    .update({ coach_read_at: new Date().toISOString() })
    .eq('org_id', m.org_id)
    .eq('id', input.feedbackId);

  return { ok: true as const };
}

export async function markFeedbackAsRead(feedbackId: string) {
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) throw new ForbiddenError();

  const { error } = await supabase
    .from('workout_feedbacks')
    .update({ coach_read_at: new Date().toISOString() })
    .eq('id', feedbackId);
  if (error) throw new ForbiddenError('Não foi possível marcar como lido.');
  return { ok: true as const };
}
