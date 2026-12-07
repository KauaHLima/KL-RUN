import crypto from 'node:crypto';
import {
  suggestWorkoutMatch,
  type PlannedWorkoutCandidate,
} from '@/domain/activities/matching';
import { calculatePaceSecPerKm } from '@/domain/shared/units';
import {
  transitionWorkoutStatus,
  type WorkoutStatus,
} from '@/domain/workouts/state-machine';
import { ForbiddenError, NotFoundError, ValidationError } from '@/lib/errors';
import { createLogger } from '@/lib/logger';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const MAX_ACTIVITY_FILE_BYTES = 20 * 1024 * 1024; // 20 MB

async function getAthleteAuth() {
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) throw new ForbiddenError();

  const [{ data: membership }, { data: profile }] = await Promise.all([
    supabase
      .from('memberships')
      .select('org_id')
      .eq('user_id', authData.user.id)
      .eq('status', 'active')
      .limit(1)
      .maybeSingle(),
    supabase
      .from('profiles')
      .select('timezone')
      .eq('id', authData.user.id)
      .maybeSingle(),
  ]);

  if (!membership) throw new ForbiddenError('Assessoria não encontrada.');
  return {
    supabase,
    userId: authData.user.id,
    orgId: String(membership.org_id),
    timezone: String(profile?.timezone ?? 'America/Sao_Paulo'),
  };
}

export async function createManualActivity(input: {
  startedAtIso: string;
  distanceM: number;
  durationS: number;
  avgHr?: number | null;
}) {
  const ctx = await getAthleteAuth();
  const startedAt = new Date(input.startedAtIso);
  if (Number.isNaN(startedAt.getTime())) {
    throw new ValidationError('Data e hora inválidas.');
  }

  const avgPace = calculatePaceSecPerKm(input.distanceM, input.durationS);
  const { data: inserted, error } = await ctx.supabase
    .from('activities')
    .insert({
      org_id: ctx.orgId,
      athlete_id: ctx.userId,
      source: 'manual',
      started_at: startedAt.toISOString(),
      distance_m: input.distanceM,
      duration_s: input.durationS,
      avg_pace_s_km: avgPace,
      avg_hr: input.avgHr ?? null,
    })
    .select('id')
    .single();

  if (error || !inserted) {
    throw new ValidationError('Não foi possível registrar a atividade.');
  }

  const { data: plannedRows } = await ctx.supabase
    .from('workouts')
    .select('id, athlete_id, scheduled_on, planned_distance_m, status')
    .eq('org_id', ctx.orgId)
    .eq('athlete_id', ctx.userId)
    .eq('status', 'planned');

  const candidates: PlannedWorkoutCandidate[] = (plannedRows ?? []).map((w) => ({
    id: String(w.id),
    athleteId: String(w.athlete_id),
    scheduledOn: String(w.scheduled_on),
    plannedDistanceM: w.planned_distance_m !== null ? Number(w.planned_distance_m) : null,
    status: w.status as WorkoutStatus,
  }));

  const suggestion = suggestWorkoutMatch(
    { athleteId: ctx.userId, startedAt, distanceM: input.distanceM },
    candidates,
    { athleteTimezone: ctx.timezone },
  );

  createLogger().info('activity.manual.created', {
    orgId: ctx.orgId,
    activityId: inserted.id,
  });

  return {
    activityId: String(inserted.id),
    avgPaceSecPerKm: avgPace,
    suggestedWorkoutId: suggestion?.workoutId ?? null,
  };
}

export async function requestActivityUploadUrl(input: {
  fileKind: 'fit' | 'gpx';
  sizeBytes: number;
}) {
  if (input.sizeBytes <= 0 || input.sizeBytes > MAX_ACTIVITY_FILE_BYTES) {
    throw new ValidationError('O arquivo deve ter no máximo 20 MB.');
  }
  const ctx = await getAthleteAuth();
  const storagePath = `${ctx.orgId}/${ctx.userId}/${crypto.randomUUID()}.${input.fileKind}`;

  const { data, error } = await ctx.supabase.storage
    .from('activity-files')
    .createSignedUploadUrl(storagePath);

  if (error || !data) {
    throw new ValidationError('Não foi possível gerar a URL de envio.');
  }

  return {
    storagePath,
    signedUrl: data.signedUrl,
    token: data.token,
  };
}

export async function confirmActivityWorkoutLink(input: {
  activityId: string;
  workoutId: string;
  nextStatus: 'done' | 'partial';
}) {
  const ctx = await getAthleteAuth();

  const { data: workout } = await ctx.supabase
    .from('workouts')
    .select('id, status')
    .eq('org_id', ctx.orgId)
    .eq('athlete_id', ctx.userId)
    .eq('id', input.workoutId)
    .maybeSingle();

  if (!workout) throw new NotFoundError('Treino não encontrado.');

  const nextStatus = transitionWorkoutStatus(
    workout.status as WorkoutStatus,
    input.nextStatus,
  );

  const [{ error: actErr }, { error: woErr }] = await Promise.all([
    ctx.supabase
      .from('activities')
      .update({ workout_id: input.workoutId })
      .eq('org_id', ctx.orgId)
      .eq('athlete_id', ctx.userId)
      .eq('id', input.activityId),
    ctx.supabase
      .from('workouts')
      .update({ status: nextStatus })
      .eq('org_id', ctx.orgId)
      .eq('athlete_id', ctx.userId)
      .eq('id', input.workoutId),
  ]);

  if (actErr || woErr) {
    throw new ValidationError('Não foi possível vincular a atividade ao treino.');
  }

  return { ok: true as const, status: nextStatus };
}
