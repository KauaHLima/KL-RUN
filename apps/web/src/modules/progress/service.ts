import { computeRaceCountdownDays } from '@/domain/athlete/anamnesis';
import {
  calculateAdherence,
  calculateAveragePace,
  calculateVolumeMetrics,
  type BestEffortEntry,
  type MetricActivity,
} from '@/domain/metrics/metrics';
import {
  buildPersonalRecordHistory,
  getCurrentRecordsMap,
  type PersonalRecordHistoryItem,
} from '@/domain/metrics/records';
import { calculatePaceSecPerKm } from '@/domain/shared/units';
import {
  deriveWorkoutStatus,
  getLocalDateInTimezone,
  type WorkoutStatus,
} from '@/domain/workouts/state-machine';
import { getServerSession } from '@/lib/auth/session';
import { ForbiddenError } from '@/lib/errors';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export interface ThreeKmEvolutionPoint {
  testedOn: string;
  durationS: number;
  paceSecPerKm: number;
}

export interface ProgressActivityPoint {
  dateIso: string;
  distanceM: number;
  durationS: number;
}

export async function recalculateAthletePersonalRecords(
  orgId: string,
  athleteId: string,
): Promise<PersonalRecordHistoryItem[]> {
  const supabase = await createSupabaseServerClient();
  const { data: acts } = await supabase
    .from('activities')
    .select('id, started_at, distance_m, duration_s, best_efforts')
    .eq('org_id', orgId)
    .eq('athlete_id', athleteId);

  const mapped: MetricActivity[] = (acts ?? []).map((a) => ({
    id: String(a.id),
    startedAt: new Date(String(a.started_at)),
    distanceM: Number(a.distance_m),
    durationS: Number(a.duration_s),
    bestEfforts: Array.isArray(a.best_efforts)
      ? (a.best_efforts as BestEffortEntry[])
      : null,
  }));

  const history = buildPersonalRecordHistory(mapped);

  await supabase
    .from('personal_records')
    .delete()
    .eq('org_id', orgId)
    .eq('athlete_id', athleteId);

  if (history.length > 0) {
    await supabase.from('personal_records').insert(
      history.map((h) => ({
        org_id: orgId,
        athlete_id: athleteId,
        distance_key: h.distanceKey,
        duration_s: h.durationS,
        activity_id: h.activityId,
        achieved_at: h.achievedAt.toISOString(),
        is_current: h.isCurrent,
      })),
    );
  }

  return history;
}

export async function getAthleteProgressData() {
  const [session, supabase] = await Promise.all([
    getServerSession(),
    createSupabaseServerClient(),
  ]);
  if (!session) throw new ForbiddenError();

  const userId = session.user.id;
  const timezone = session.profile.timezone;
  const now = new Date();
  const todayIso = getLocalDateInTimezone(now, timezone);

  const [{ data: acts }, { data: workouts }, { data: goals }, { data: tests }] =
    await Promise.all([
      supabase
        .from('activities')
        .select('id, started_at, distance_m, duration_s, best_efforts')
        .eq('athlete_id', userId)
        .order('started_at', { ascending: false }),
      supabase
        .from('workouts')
        .select('scheduled_on, status')
        .eq('athlete_id', userId)
        .lte('scheduled_on', todayIso),
      supabase
        .from('goals')
        .select('name, race_date, distance_m')
        .eq('athlete_id', userId)
        .gte('race_date', todayIso)
        .order('race_date', { ascending: true })
        .limit(1),
      supabase
        .from('fitness_tests')
        .select('tested_on, distance_m, duration_s')
        .eq('athlete_id', userId)
        .eq('kind', '3k')
        .order('tested_on', { ascending: true }),
    ]);

  const metricActivities: MetricActivity[] = (acts ?? []).map((a) => ({
    id: String(a.id),
    startedAt: new Date(String(a.started_at)),
    distanceM: Number(a.distance_m),
    durationS: Number(a.duration_s),
    bestEfforts: Array.isArray(a.best_efforts)
      ? (a.best_efforts as BestEffortEntry[])
      : null,
  }));

  const volume = calculateVolumeMetrics(metricActivities, timezone, todayIso);
  const avgPaceSecPerKm = calculateAveragePace(metricActivities);
  const adherence = calculateAdherence(
    (workouts ?? []).map((w) => ({
      status: deriveWorkoutStatus({
        storedStatus: w.status as WorkoutStatus,
        scheduledOn: String(w.scheduled_on),
        athleteTimezone: timezone,
        now,
      }),
    })),
  );

  const history = buildPersonalRecordHistory(metricActivities);
  const currentRecords = getCurrentRecordsMap(history);

  const nextGoalRow = goals?.[0];
  const nextGoal = nextGoalRow
    ? {
        name: String(nextGoalRow.name),
        raceDate: String(nextGoalRow.race_date),
        countdownDays: computeRaceCountdownDays(String(nextGoalRow.race_date), todayIso),
      }
    : null;

  const threeKmEvolution: ThreeKmEvolutionPoint[] = (tests ?? []).map((t) => {
    const dist = Number(t.distance_m);
    const dur = Number(t.duration_s);
    return {
      testedOn: String(t.tested_on),
      durationS: dur,
      paceSecPerKm: calculatePaceSecPerKm(dist, dur) ?? 0,
    };
  });

  const activityPoints: ProgressActivityPoint[] = metricActivities.map((a) => ({
    dateIso: getLocalDateInTimezone(a.startedAt, timezone),
    distanceM: a.distanceM,
    durationS: a.durationS,
  }));

  return {
    todayIso,
    volume,
    avgPaceSecPerKm,
    adherence,
    nextGoal,
    threeKmEvolution,
    activityPoints,
    currentRecords,
    recordHistory: history.map((h) => ({
      distanceKey: h.distanceKey,
      durationS: h.durationS,
      achievedAtIso: h.achievedAt.toISOString().slice(0, 10),
      isCurrent: h.isCurrent,
    })),
  };
}
