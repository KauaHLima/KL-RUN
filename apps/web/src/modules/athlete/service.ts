import {
  anamnesisAnswersSchema,
  computeRaceCountdownDays,
  isValidPrivacyRadiusM,
  nextAnamnesisVersion,
  PRIVACY_RADIUS_LIMITS,
  type AnamnesisAnswers,
} from '@/domain/athlete/anamnesis';
import type { WorkoutStructureV1 } from '@/domain/workouts/schema';
import {
  deriveWorkoutStatus,
  getLocalDateInTimezone,
  type WorkoutStatus,
} from '@/domain/workouts/state-machine';
import type { PaceZone } from '@/domain/zones/calculator';
import { getServerSession } from '@/lib/auth/session';
import { ForbiddenError, ValidationError } from '@/lib/errors';
import { createLogger } from '@/lib/logger';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const HEALTH_CONSENT_VERSION = '2026-12';

export interface AthleteWorkoutView {
  id: string;
  scheduledOn: string;
  title: string;
  type: string;
  status: WorkoutStatus;
  plannedDistanceM: number;
  plannedDurationS: number;
  structure: WorkoutStructureV1;
  paceZoneSetId: string | null;
  zones: PaceZone[];
  coachNotes: string | null;
}

export interface AthleteGoalView {
  id: string;
  name: string;
  raceDate: string;
  distanceM: number;
  targetTimeS: number | null;
  countdownDays: number;
}

async function getAthleteContext() {
  const [session, supabase] = await Promise.all([
    getServerSession(),
    createSupabaseServerClient(),
  ]);
  if (!session) throw new ForbiddenError();

  return {
    supabase,
    userId: session.user.id,
    orgId: session.membership?.orgId ?? null,
    fullName: session.profile.fullName,
    timezone: session.profile.timezone,
    privacyRadiusM: session.profile.privacyRadiusM,
  };
}

export async function getAthleteTodayData(): Promise<{
  todayIso: string;
  timezone: string;
  workout: AthleteWorkoutView | null;
  nextGoal: AthleteGoalView | null;
  anamnesisPending: boolean;
  garminConnected: boolean;
}> {
  const ctx = await getAthleteContext();
  const now = new Date();
  const todayIso = getLocalDateInTimezone(now, ctx.timezone);

  const [{ data: wo }, { data: goals }, anamnesisRes, { data: garminRow }] = await Promise.all([
    ctx.supabase
      .from('workouts')
      .select('*')
      .eq('athlete_id', ctx.userId)
      .eq('scheduled_on', todayIso)
      .limit(1)
      .maybeSingle(),
    ctx.supabase
      .from('goals')
      .select('id, name, race_date, distance_m, target_time_s')
      .eq('athlete_id', ctx.userId)
      .gte('race_date', todayIso)
      .order('race_date', { ascending: true })
      .limit(1),
    ctx.orgId
      ? ctx.supabase.rpc('read_anamnesis', { p_org_id: ctx.orgId, p_athlete_id: ctx.userId })
      : ctx.supabase
          .from('anamneses')
          .select('id')
          .eq('athlete_id', ctx.userId)
          .limit(1),
    ctx.supabase
      .from('integrations')
      .select('id')
      .eq('athlete_id', ctx.userId)
      .eq('provider', 'garmin')
      .limit(1)
      .maybeSingle(),
  ]);

  let zones: PaceZone[] = [];
  if (wo?.pace_zone_set_id) {
    const { data: zs } = await ctx.supabase
      .from('pace_zone_sets')
      .select('zones')
      .eq('id', wo.pace_zone_set_id)
      .maybeSingle();
    zones = (zs?.zones as PaceZone[]) ?? [];
  }

  const workout: AthleteWorkoutView | null = wo
    ? {
        id: String(wo.id),
        scheduledOn: String(wo.scheduled_on),
        title: String(wo.title),
        type: String(wo.type),
        status: deriveWorkoutStatus({
          storedStatus: wo.status as WorkoutStatus,
          scheduledOn: String(wo.scheduled_on),
          athleteTimezone: ctx.timezone,
          now,
        }),
        plannedDistanceM: Number(wo.planned_distance_m ?? 0),
        plannedDurationS: Number(wo.planned_duration_s ?? 0),
        structure: wo.structure as WorkoutStructureV1,
        paceZoneSetId: wo.pace_zone_set_id ? String(wo.pace_zone_set_id) : null,
        zones,
        coachNotes: wo.coach_notes ? String(wo.coach_notes) : null,
      }
    : null;

  const firstGoal = goals?.[0];
  const nextGoal: AthleteGoalView | null = firstGoal
    ? {
        id: String(firstGoal.id),
        name: String(firstGoal.name),
        raceDate: String(firstGoal.race_date),
        distanceM: Number(firstGoal.distance_m),
        targetTimeS: firstGoal.target_time_s !== null ? Number(firstGoal.target_time_s) : null,
        countdownDays: computeRaceCountdownDays(String(firstGoal.race_date), todayIso),
      }
    : null;

  const hasAnamnesis =
    Array.isArray(anamnesisRes.data) && anamnesisRes.data.length > 0;

  return {
    todayIso,
    timezone: ctx.timezone,
    workout,
    nextGoal,
    anamnesisPending: !hasAnamnesis,
    garminConnected: Boolean(garminRow),
  };
}

export async function getAthleteScheduleData(): Promise<{
  todayIso: string;
  weekStartIso: string;
  timezone: string;
  weekWorkouts: Array<{
    id: string;
    scheduledOn: string;
    title: string;
    type: string;
    status: WorkoutStatus;
    plannedDistanceM: number;
    plannedDurationS: number;
  }>;
  monthWorkouts: Array<{
    id: string;
    scheduledOn: string;
    title: string;
    type: string;
    status: WorkoutStatus;
    plannedDistanceM: number;
    plannedDurationS: number;
  }>;
}> {
  const ctx = await getAthleteContext();
  const now = new Date();
  const todayIso = getLocalDateInTimezone(now, ctx.timezone);
  const monthStart = `${todayIso.slice(0, 7)}-01`;
  const [y, m, d] = todayIso.split('-').map(Number);
  const utcToday = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
  const diffMon = utcToday.getUTCDay() === 0 ? -6 : 1 - utcToday.getUTCDay();
  utcToday.setUTCDate(utcToday.getUTCDate() + diffMon);
  const weekStartIso = utcToday.toISOString().slice(0, 10);
  utcToday.setUTCDate(utcToday.getUTCDate() + 6);
  const weekEndIso = utcToday.toISOString().slice(0, 10);

  const monthEndDate = new Date(Date.UTC(y ?? 1970, m ?? 1, 0)).toISOString().slice(0, 10);
  const rangeStart = monthStart < weekStartIso ? monthStart : weekStartIso;
  const rangeEnd = monthEndDate > weekEndIso ? monthEndDate : weekEndIso;

  const { data: rows } = await ctx.supabase
    .from('workouts')
    .select('id, scheduled_on, title, type, status, planned_distance_m, planned_duration_s')
    .eq('athlete_id', ctx.userId)
    .gte('scheduled_on', rangeStart)
    .lte('scheduled_on', rangeEnd)
    .order('scheduled_on', { ascending: true });

  const mapped = (rows ?? []).map((w) => ({
    id: String(w.id),
    scheduledOn: String(w.scheduled_on),
    title: String(w.title),
    type: String(w.type),
    status: deriveWorkoutStatus({
      storedStatus: w.status as WorkoutStatus,
      scheduledOn: String(w.scheduled_on),
      athleteTimezone: ctx.timezone,
      now,
    }),
    plannedDistanceM: Number(w.planned_distance_m ?? 0),
    plannedDurationS: Number(w.planned_duration_s ?? 0),
  }));

  return {
    todayIso,
    weekStartIso,
    timezone: ctx.timezone,
    weekWorkouts: mapped.filter((w) => w.scheduledOn >= weekStartIso && w.scheduledOn <= weekEndIso),
    monthWorkouts: mapped.filter((w) => w.scheduledOn.startsWith(todayIso.slice(0, 7))),
  };
}

export async function getAthleteProfileSettings() {
  const ctx = await getAthleteContext();
  const todayIso = getLocalDateInTimezone(new Date(), ctx.timezone);

  const [{ data: consent }, { data: goals }, anamnesisRes] = await Promise.all([
    ctx.supabase
      .from('consents')
      .select('id, granted_at')
      .eq('user_id', ctx.userId)
      .eq('purpose', 'health_data')
      .is('revoked_at', null)
      .limit(1)
      .maybeSingle(),
    ctx.supabase
      .from('goals')
      .select('id, name, race_date, distance_m, target_time_s')
      .eq('athlete_id', ctx.userId)
      .order('race_date', { ascending: true }),
    ctx.orgId
      ? ctx.supabase.rpc('read_anamnesis', { p_org_id: ctx.orgId, p_athlete_id: ctx.userId })
      : Promise.resolve({ data: null }),
  ]);

  const latestAnamnesis =
    Array.isArray(anamnesisRes.data) && anamnesisRes.data.length > 0
      ? (anamnesisRes.data[0] as { version?: number; answers?: AnamnesisAnswers })
      : null;

  return {
    fullName: ctx.fullName,
    timezone: ctx.timezone,
    privacyRadiusM: ctx.privacyRadiusM,
    hasActiveHealthConsent: Boolean(consent),
    latestAnamnesisVersion: latestAnamnesis?.version ?? 0,
    latestAnamnesisAnswers: latestAnamnesis?.answers ?? null,
    goals: (goals ?? []).map((g) => ({
      id: String(g.id),
      name: String(g.name),
      raceDate: String(g.race_date),
      distanceM: Number(g.distance_m),
      targetTimeS: g.target_time_s !== null ? Number(g.target_time_s) : null,
      countdownDays: computeRaceCountdownDays(String(g.race_date), todayIso),
    })),
  };
}

export async function submitAnamnesisVersion(answers: AnamnesisAnswers) {
  const ctx = await getAthleteContext();
  if (!ctx.orgId) throw new ForbiddenError('Vincule-se a uma assessoria antes de enviar a anamnese.');

  const parsed = anamnesisAnswersSchema.safeParse(answers);
  if (!parsed.success) throw new ValidationError('Preencha todas as etapas da anamnese.');

  const currentRes = await ctx.supabase.rpc('read_anamnesis', {
    p_org_id: ctx.orgId,
    p_athlete_id: ctx.userId,
  });
  const currentVersion =
    Array.isArray(currentRes.data) && currentRes.data.length > 0
      ? Number((currentRes.data[0] as { version?: number }).version ?? 0)
      : 0;
  const version = nextAnamnesisVersion(currentVersion);

  const { error } = await ctx.supabase.from('anamneses').insert({
    org_id: ctx.orgId,
    athlete_id: ctx.userId,
    version,
    answers: parsed.data,
  });

  if (error) throw new ValidationError('Não foi possível salvar a nova versão da anamnese.');
  createLogger().info('athlete.anamnesis.version_saved', { orgId: ctx.orgId, version });
  return { version };
}

export async function upsertGoal(input: {
  id?: string;
  name: string;
  raceDate: string;
  distanceM: number;
  targetTimeS?: number | null;
}) {
  const ctx = await getAthleteContext();
  if (!ctx.orgId) throw new ForbiddenError();

  const { error } = await ctx.supabase.from('goals').upsert({
    ...(input.id ? { id: input.id } : {}),
    org_id: ctx.orgId,
    athlete_id: ctx.userId,
    name: input.name.trim(),
    race_date: input.raceDate,
    distance_m: input.distanceM,
    target_time_s: input.targetTimeS ?? null,
  });
  if (error) throw new ValidationError('Não foi possível salvar a prova-alvo.');
  return { ok: true as const };
}

export async function updateAthleteProfile(input: {
  fullName: string;
  timezone: string;
  privacyRadiusM: number;
}) {
  const ctx = await getAthleteContext();
  if (!isValidPrivacyRadiusM(input.privacyRadiusM)) {
    throw new ValidationError(
      `O raio de privacidade deve ficar entre ${PRIVACY_RADIUS_LIMITS.minM} m e ${PRIVACY_RADIUS_LIMITS.maxM} m.`,
    );
  }
  const { error } = await ctx.supabase
    .from('profiles')
    .update({
      full_name: input.fullName.trim(),
      timezone: input.timezone,
      privacy_radius_m: input.privacyRadiusM,
    })
    .eq('id', ctx.userId);
  if (error) throw new ValidationError('Não foi possível atualizar seu perfil.');
  return { ok: true as const };
}

export async function setHealthConsent(grant: boolean) {
  const ctx = await getAthleteContext();
  if (!ctx.orgId) throw new ForbiddenError();

  if (grant) {
    const { error } = await ctx.supabase.from('consents').insert({
      user_id: ctx.userId,
      org_id: ctx.orgId,
      purpose: 'health_data',
      version: HEALTH_CONSENT_VERSION,
    });
    if (error) throw new ValidationError('Não foi possível registrar o consentimento.');
  } else {
    const { error } = await ctx.supabase
      .from('consents')
      .update({ revoked_at: new Date().toISOString() })
      .eq('user_id', ctx.userId)
      .eq('org_id', ctx.orgId)
      .eq('purpose', 'health_data')
      .is('revoked_at', null);
    if (error) throw new ValidationError('Não foi possível revogar o consentimento.');
  }
  createLogger().info('athlete.health_consent.updated', { orgId: ctx.orgId, granted: grant });
  return { ok: true as const };
}

export async function signOutAthlete() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
}
