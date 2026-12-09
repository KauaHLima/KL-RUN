import { computeRaceCountdownDays } from '@/domain/athlete/anamnesis';
import { getLocalDateInTimezone } from '@/domain/workouts/state-machine';
import { getServerSession } from '@/lib/auth/session';
import { ForbiddenError, ValidationError } from '@/lib/errors';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export type PbDistanceKey = '5K' | '10K' | '21.1K' | '42.2K';

const PB_DISTANCE_METERS: Record<PbDistanceKey, number> = {
  '5K': 5000,
  '10K': 10000,
  '21.1K': 21100,
  '42.2K': 42200,
};

export interface ProfilePersonalRecord {
  id: string;
  distanceKey: PbDistanceKey;
  durationS: number;
  achievedAt: string;
}

export interface ProfileGoalItem {
  id: string;
  athleteId: string;
  athleteName: string;
  name: string;
  raceDate: string;
  distanceM: number;
  targetTimeS: number | null;
  countdownDays: number;
}

export interface CoachLinkedAthleteSummary {
  athleteId: string;
  fullName: string;
  nextRaceName: string | null;
  nextRaceDate: string | null;
}

export interface ProfileHubData {
  role: 'owner' | 'coach' | 'athlete' | 'guardian';
  todayIso: string;
  profile: {
    fullName: string;
    phone: string | null;
    birthDate: string | null;
    email: string | null;
    orgName: string | null;
  };
  personalRecords: ProfilePersonalRecord[];
  goals: ProfileGoalItem[];
  linkedAthletes: CoachLinkedAthleteSummary[];
  teamGoals: ProfileGoalItem[];
}

export async function getProfileHubData(): Promise<ProfileHubData> {
  const [session, supabase] = await Promise.all([
    getServerSession(),
    createSupabaseServerClient(),
  ]);
  if (!session) throw new ForbiddenError();

  const userId = session.user.id;
  const orgId = session.membership?.orgId ?? null;
  const role = session.membership?.role ?? 'athlete';
  const todayIso = getLocalDateInTimezone(new Date(), session.profile.timezone);

  const { data: profileRow } = await supabase
    .from('profiles')
    .select('full_name, phone, birth_date')
    .eq('id', userId)
    .maybeSingle();

  const profile = {
    fullName: profileRow?.full_name ? String(profileRow.full_name) : session.profile.fullName,
    phone: profileRow?.phone ? String(profileRow.phone) : null,
    birthDate: profileRow?.birth_date ? String(profileRow.birth_date) : null,
    email: session.user.email,
    orgName: session.membership?.orgName ?? null,
  };

  if (role === 'coach' || role === 'owner') {
    if (!orgId) {
      return {
        role,
        todayIso,
        profile,
        personalRecords: [],
        goals: [],
        linkedAthletes: [],
        teamGoals: [],
      };
    }

    let athleteIds: string[] = [];
    if (role === 'coach') {
      const { data: links } = await supabase
        .from('coach_athletes')
        .select('athlete_id')
        .eq('org_id', orgId)
        .eq('coach_id', userId)
        .is('ended_at', null);
      athleteIds = (links ?? []).map((r) => String(r.athlete_id));
    } else {
      const { data: members } = await supabase
        .from('memberships')
        .select('user_id')
        .eq('org_id', orgId)
        .eq('role', 'athlete')
        .eq('status', 'active');
      athleteIds = (members ?? []).map((r) => String(r.user_id));
    }

    if (athleteIds.length === 0) {
      return {
        role,
        todayIso,
        profile,
        personalRecords: [],
        goals: [],
        linkedAthletes: [],
        teamGoals: [],
      };
    }

    const [{ data: athleteProfiles }, { data: goalRows }] = await Promise.all([
      supabase.from('profiles').select('id, full_name').in('id', athleteIds),
      supabase
        .from('goals')
        .select('id, athlete_id, name, race_date, distance_m, target_time_s')
        .eq('org_id', orgId)
        .in('athlete_id', athleteIds)
        .order('race_date', { ascending: true }),
    ]);

    const nameById = new Map<string, string>(
      (athleteProfiles ?? []).map((p) => [String(p.id), String(p.full_name)]),
    );

    const teamGoals: ProfileGoalItem[] = (goalRows ?? []).map((g) => {
      const aid = String(g.athlete_id);
      const raceDate = String(g.race_date);
      return {
        id: String(g.id),
        athleteId: aid,
        athleteName: nameById.get(aid) ?? 'Atleta',
        name: String(g.name),
        raceDate,
        distanceM: Number(g.distance_m),
        targetTimeS: g.target_time_s !== null ? Number(g.target_time_s) : null,
        countdownDays: computeRaceCountdownDays(raceDate, todayIso),
      };
    });

    const linkedAthletes: CoachLinkedAthleteSummary[] = athleteIds.map((aid) => {
      const upcoming = teamGoals.find((g) => g.athleteId === aid && g.raceDate >= todayIso);
      return {
        athleteId: aid,
        fullName: nameById.get(aid) ?? 'Atleta',
        nextRaceName: upcoming?.name ?? null,
        nextRaceDate: upcoming?.raceDate ?? null,
      };
    });

    return {
      role,
      todayIso,
      profile,
      personalRecords: [],
      goals: [],
      linkedAthletes,
      teamGoals,
    };
  }

  // Visão do Atleta
  const [{ data: pbRows }, { data: goalRows }] = await Promise.all([
    supabase
      .from('personal_records')
      .select('id, distance_key, duration_s, achieved_at')
      .eq('athlete_id', userId)
      .eq('is_current', true),
    supabase
      .from('goals')
      .select('id, name, race_date, distance_m, target_time_s')
      .eq('athlete_id', userId)
      .order('race_date', { ascending: true }),
  ]);

  const personalRecords: ProfilePersonalRecord[] = (pbRows ?? []).map((r) => ({
    id: String(r.id),
    distanceKey: r.distance_key as PbDistanceKey,
    durationS: Number(r.duration_s),
    achievedAt: String(r.achieved_at).slice(0, 10),
  }));

  const goals: ProfileGoalItem[] = (goalRows ?? []).map((g) => {
    const raceDate = String(g.race_date);
    return {
      id: String(g.id),
      athleteId: userId,
      athleteName: profile.fullName,
      name: String(g.name),
      raceDate,
      distanceM: Number(g.distance_m),
      targetTimeS: g.target_time_s !== null ? Number(g.target_time_s) : null,
      countdownDays: computeRaceCountdownDays(raceDate, todayIso),
    };
  });

  return {
    role,
    todayIso,
    profile,
    personalRecords,
    goals,
    linkedAthletes: [],
    teamGoals: [],
  };
}

export async function upsertAthletePersonalRecord(input: {
  distanceKey: PbDistanceKey;
  durationS: number;
  achievedAt: string;
}) {
  const [session, supabase] = await Promise.all([
    getServerSession(),
    createSupabaseServerClient(),
  ]);
  if (!session || !session.membership) {
    throw new ForbiddenError('Vincule-se a uma assessoria para registrar recordes.');
  }

  const orgId = session.membership.orgId;
  const userId = session.user.id;
  const startedAt = `${input.achievedAt}T08:00:00Z`;

  const { data: activity, error: actErr } = await supabase
    .from('activities')
    .insert({
      org_id: orgId,
      athlete_id: userId,
      source: 'manual',
      started_at: startedAt,
      distance_m: PB_DISTANCE_METERS[input.distanceKey],
      duration_s: input.durationS,
    })
    .select('id')
    .single();

  if (actErr || !activity) {
    throw new ValidationError('Não foi possível registrar a atividade base do recorde.');
  }

  await supabase
    .from('personal_records')
    .update({ is_current: false })
    .eq('org_id', orgId)
    .eq('athlete_id', userId)
    .eq('distance_key', input.distanceKey)
    .eq('is_current', true);

  const { error: pbErr } = await supabase.from('personal_records').insert({
    org_id: orgId,
    athlete_id: userId,
    distance_key: input.distanceKey,
    duration_s: input.durationS,
    activity_id: String(activity.id),
    achieved_at: startedAt,
    is_current: true,
  });

  if (pbErr) {
    throw new ValidationError('Não foi possível salvar o recorde pessoal.');
  }
  return { ok: true as const };
}

export async function upsertAthleteProfileGoal(input: {
  id?: string;
  name: string;
  raceDate: string;
  distanceM: number;
  targetTimeS?: number | null;
}) {
  const [session, supabase] = await Promise.all([
    getServerSession(),
    createSupabaseServerClient(),
  ]);
  if (!session || !session.membership) {
    throw new ForbiddenError('Vincule-se a uma assessoria para cadastrar provas.');
  }

  const { error } = await supabase.from('goals').upsert({
    ...(input.id ? { id: input.id } : {}),
    org_id: session.membership.orgId,
    athlete_id: session.user.id,
    name: input.name.trim(),
    race_date: input.raceDate,
    distance_m: input.distanceM,
    target_time_s: input.targetTimeS ?? null,
  });

  if (error) {
    throw new ValidationError('Não foi possível salvar a prova.');
  }
  return { ok: true as const };
}

export interface AthleteQuickPreview {
  athleteId: string;
  fullName: string;
  weekStartIso: string;
  weekEndIso: string;
  personalRecords: ProfilePersonalRecord[];
  weekWorkouts: Array<{
    id: string;
    scheduledOn: string;
    title: string;
    type: string;
    plannedDistanceM: number;
    plannedDurationS: number;
    status: 'planned' | 'done' | 'partial' | 'skipped';
  }>;
}

export async function getAthleteQuickPreview(
  athleteId: string,
): Promise<AthleteQuickPreview> {
  const [session, supabase] = await Promise.all([
    getServerSession(),
    createSupabaseServerClient(),
  ]);
  if (
    !session ||
    !session.membership ||
    (session.membership.role !== 'coach' && session.membership.role !== 'owner')
  ) {
    throw new ForbiddenError('Apenas treinadores e donos podem consultar atletas.');
  }

  const orgId = session.membership.orgId;
  const todayIso = getLocalDateInTimezone(new Date(), session.profile.timezone);
  const [y, m, d] = todayIso.split('-').map(Number);
  const utc = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1));
  const diffMon = utc.getUTCDay() === 0 ? -6 : 1 - utc.getUTCDay();
  utc.setUTCDate(utc.getUTCDate() + diffMon);
  const weekStartIso = utc.toISOString().slice(0, 10);
  utc.setUTCDate(utc.getUTCDate() + 6);
  const weekEndIso = utc.toISOString().slice(0, 10);

  const [{ data: profile }, { data: pbRows }, { data: workoutRows }] = await Promise.all([
    supabase.from('profiles').select('full_name').eq('id', athleteId).maybeSingle(),
    supabase
      .from('personal_records')
      .select('id, distance_key, duration_s, achieved_at')
      .eq('org_id', orgId)
      .eq('athlete_id', athleteId)
      .eq('is_current', true),
    supabase
      .from('workouts')
      .select('id, scheduled_on, title, type, planned_distance_m, planned_duration_s, status')
      .eq('org_id', orgId)
      .eq('athlete_id', athleteId)
      .gte('scheduled_on', weekStartIso)
      .lte('scheduled_on', weekEndIso)
      .order('scheduled_on', { ascending: true }),
  ]);

  return {
    athleteId,
    fullName: profile?.full_name ? String(profile.full_name) : 'Atleta',
    weekStartIso,
    weekEndIso,
    personalRecords: (pbRows ?? []).map((r) => ({
      id: String(r.id),
      distanceKey: r.distance_key as PbDistanceKey,
      durationS: Number(r.duration_s),
      achievedAt: String(r.achieved_at).slice(0, 10),
    })),
    weekWorkouts: (workoutRows ?? []).map((w) => ({
      id: String(w.id),
      scheduledOn: String(w.scheduled_on),
      title: String(w.title),
      type: String(w.type),
      plannedDistanceM: Number(w.planned_distance_m ?? 0),
      plannedDurationS: Number(w.planned_duration_s ?? 0),
      status: w.status as 'planned' | 'done' | 'partial' | 'skipped',
    })),
  };
}
