import { calculateAdherence } from '@/domain/metrics/metrics';
import {
  deriveWorkoutStatus,
  getLocalDateInTimezone,
  type WorkoutStatus,
} from '@/domain/workouts/state-machine';
import { manualZoneCalculator, type PaceZone } from '@/domain/zones/calculator';
import { getServerSession } from '@/lib/auth/session';
import { ForbiddenError, NotFoundError, ValidationError } from '@/lib/errors';
import { createLogger } from '@/lib/logger';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export interface PendingJoinRequest {
  userId: string;
  fullName: string;
}

export interface DashboardAthleteRow {
  athleteId: string;
  fullName: string;
  currentPlanName: string | null;
  adherencePercent: number;
  plannedWeekCount: number;
  completedWeekCount: number;
  pendingFeedbacksCount: number;
  lastActivityAt: string | null;
}

export type AnamnesisState =
  | { status: 'ok'; version: number; createdAt: string; answers: Record<string, unknown> }
  | { status: 'no_consent' }
  | { status: 'empty' };

export interface AthleteProfileDetail {
  orgId: string;
  athleteId: string;
  fullName: string;
  timezone: string;
  anamnesis: AnamnesisState;
  goals: { id: string; name: string; raceDate: string; distanceM: number; targetTimeS: number | null }[];
  fitnessTests: { id: string; kind: string; testedOn: string; distanceM: number; durationS: number }[];
  zoneSets: { id: string; validFrom: string; method: string; zones: PaceZone[] }[];
  plans: { id: string; name: string; startsOn: string; endsOn: string; status: string }[];
  personalRecords: { distanceKey: string; durationS: number }[];
}

async function getCoachContext() {
  const [session, supabase] = await Promise.all([
    getServerSession(),
    createSupabaseServerClient(),
  ]);
  if (
    !session ||
    !session.membership ||
    (session.membership.role !== 'owner' && session.membership.role !== 'coach')
  ) {
    throw new ForbiddenError();
  }
  return {
    supabase,
    userId: session.user.id,
    orgId: session.membership.orgId,
    role: session.membership.role,
  };
}

async function assertWritableOrg(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  orgId: string,
) {
  const { data: org } = await supabase
    .from('organizations')
    .select('billing_status')
    .eq('id', orgId)
    .maybeSingle();
  if (!org || org.billing_status === 'read_only') {
    throw new ForbiddenError('Assessoria em modo somente leitura. Escrita bloqueada.');
  }
}

export async function listCoachDashboardAthletes(): Promise<{
  orgId: string | null;
  athletes: DashboardAthleteRow[];
  pendingRequests: PendingJoinRequest[];
}> {
  const ctx = await getCoachContext().catch(() => null);
  if (!ctx) return { orgId: null, athletes: [], pendingRequests: [] };

  const { supabase, orgId } = ctx;
  const [{ data: links }, pendingRequests] = await Promise.all([
    supabase
      .from('coach_athletes')
      .select('athlete_id, profiles:athlete_id(full_name, timezone)')
      .eq('org_id', orgId)
      .is('ended_at', null),
    (async (): Promise<PendingJoinRequest[]> => {
      try {
        const admin = createSupabaseAdminClient();
        const { data: pending } = await admin
          .from('memberships')
          .select('user_id, profiles:user_id(full_name)')
          .eq('org_id', orgId)
          .eq('role', 'athlete')
          .eq('status', 'inactive');
        return (pending ?? []).map((row) => {
          const prof = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
          return {
            userId: String(row.user_id),
            fullName:
              prof && typeof prof === 'object' && 'full_name' in prof
                ? String(prof.full_name)
                : 'Atleta',
          };
        });
      } catch {
        return [];
      }
    })(),
  ]);

  const athleteIds = (links ?? []).map((row) => String(row.athlete_id));
  if (athleteIds.length === 0) return { orgId, athletes: [], pendingRequests };

  const now = new Date();
  const weekAgoIso = new Date(now.getTime() - 7 * 86_400_000).toISOString().slice(0, 10);

  const [{ data: workouts }, { data: feedbacks }, { data: activities }, { data: plans }] =
    await Promise.all([
      supabase
        .from('workouts')
        .select('athlete_id, scheduled_on, status')
        .eq('org_id', orgId)
        .in('athlete_id', athleteIds)
        .gte('scheduled_on', weekAgoIso),
      supabase
        .from('workout_feedbacks')
        .select('id, athlete_id, coach_replies(id)')
        .eq('org_id', orgId)
        .in('athlete_id', athleteIds),
      supabase
        .from('activities')
        .select('athlete_id, started_at')
        .eq('org_id', orgId)
        .in('athlete_id', athleteIds)
        .order('started_at', { ascending: false }),
      supabase
        .from('training_plans')
        .select('athlete_id, name, status, starts_on')
        .eq('org_id', orgId)
        .in('athlete_id', athleteIds)
        .eq('is_template', false)
        .neq('status', 'archived')
        .order('starts_on', { ascending: false }),
    ]);

  const rows: DashboardAthleteRow[] = (links ?? []).map((link) => {
    const athleteId = String(link.athlete_id);
    const profile = Array.isArray(link.profiles) ? link.profiles[0] : link.profiles;
    const fullName =
      profile && typeof profile === 'object' && 'full_name' in profile
        ? String(profile.full_name)
        : 'Atleta';
    const timezone =
      profile && typeof profile === 'object' && 'timezone' in profile && profile.timezone
        ? String(profile.timezone)
        : 'America/Sao_Paulo';

    const todayLocal = getLocalDateInTimezone(now, timezone);
    const athleteWorkouts = (workouts ?? [])
      .filter((w) => w.athlete_id === athleteId && String(w.scheduled_on) <= todayLocal)
      .map((w) => ({
        status: deriveWorkoutStatus({
          storedStatus: w.status as WorkoutStatus,
          scheduledOn: String(w.scheduled_on),
          athleteTimezone: timezone,
          now,
        }),
      }));

    const adherence = calculateAdherence(athleteWorkouts);
    const pendingFeedbacksCount = (feedbacks ?? []).filter((fb) => {
      if (fb.athlete_id !== athleteId) return false;
      const replies = Array.isArray(fb.coach_replies) ? fb.coach_replies : [];
      return replies.length === 0;
    }).length;

    const lastAct = (activities ?? []).find((a) => a.athlete_id === athleteId);
    const activePlan = (plans ?? []).find((p) => p.athlete_id === athleteId);
    return {
      athleteId,
      fullName,
      currentPlanName: activePlan?.name ? String(activePlan.name) : null,
      adherencePercent: adherence.ratePercent,
      plannedWeekCount: adherence.planned,
      completedWeekCount: adherence.completed,
      pendingFeedbacksCount,
      lastActivityAt: lastAct ? String(lastAct.started_at) : null,
    };
  });

  return { orgId, athletes: rows, pendingRequests };
}

export async function getAthleteProfileDetail(athleteId: string): Promise<AthleteProfileDetail> {
  const { supabase, orgId } = await getCoachContext();

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, full_name, timezone')
    .eq('id', athleteId)
    .maybeSingle();

  if (!profile) throw new NotFoundError('Atleta não encontrado ou sem vínculo.');

  const [anamnesisRes, goalsRes, testsRes, zonesRes, plansRes, pbsRes] = await Promise.all([
    supabase.rpc('read_anamnesis', { p_org_id: orgId, p_athlete_id: athleteId }),
    supabase
      .from('goals')
      .select('id, name, race_date, distance_m, target_time_s')
      .eq('org_id', orgId)
      .eq('athlete_id', athleteId)
      .order('race_date', { ascending: true }),
    supabase
      .from('fitness_tests')
      .select('id, kind, tested_on, distance_m, duration_s')
      .eq('org_id', orgId)
      .eq('athlete_id', athleteId)
      .order('tested_on', { ascending: false }),
    supabase
      .from('pace_zone_sets')
      .select('id, valid_from, method, zones')
      .eq('org_id', orgId)
      .eq('athlete_id', athleteId)
      .order('valid_from', { ascending: false }),
    supabase
      .from('training_plans')
      .select('id, name, starts_on, ends_on, status')
      .eq('org_id', orgId)
      .eq('athlete_id', athleteId)
      .order('starts_on', { ascending: false }),
    supabase
      .from('personal_records')
      .select('distance_key, duration_s')
      .eq('org_id', orgId)
      .eq('athlete_id', athleteId)
      .eq('is_current', true),
  ]);

  let anamnesis: AnamnesisState = { status: 'empty' };
  if (anamnesisRes.error) {
    anamnesis = { status: 'no_consent' };
  } else if (Array.isArray(anamnesisRes.data) && anamnesisRes.data.length > 0) {
    const row = anamnesisRes.data[0] as Record<string, unknown>;
    anamnesis = {
      status: 'ok',
      version: Number(row.version ?? 1),
      createdAt: String(row.created_at ?? ''),
      answers: (row.answers as Record<string, unknown>) ?? {},
    };
  }

  return {
    orgId,
    athleteId,
    fullName: String(profile.full_name),
    timezone: String(profile.timezone ?? 'America/Sao_Paulo'),
    anamnesis,
    goals: (goalsRes.data ?? []).map((g) => ({
      id: String(g.id),
      name: String(g.name),
      raceDate: String(g.race_date),
      distanceM: Number(g.distance_m),
      targetTimeS: g.target_time_s !== null ? Number(g.target_time_s) : null,
    })),
    fitnessTests: (testsRes.data ?? []).map((t) => ({
      id: String(t.id),
      kind: String(t.kind),
      testedOn: String(t.tested_on),
      distanceM: Number(t.distance_m),
      durationS: Number(t.duration_s),
    })),
    zoneSets: (zonesRes.data ?? []).map((z) => ({
      id: String(z.id),
      validFrom: String(z.valid_from),
      method: String(z.method),
      zones: (z.zones as PaceZone[]) ?? [],
    })),
    plans: (plansRes.data ?? []).map((p) => ({
      id: String(p.id),
      name: String(p.name),
      startsOn: String(p.starts_on),
      endsOn: String(p.ends_on),
      status: String(p.status),
    })),
    personalRecords: (pbsRes.data ?? []).map((r) => ({
      distanceKey: String(r.distance_key),
      durationS: Number(r.duration_s),
    })),
  };
}

export async function recordFitnessTest(input: {
  athleteId: string;
  kind: '3k' | '5k' | '10k';
  testedOn: string;
  distanceM: number;
  durationS: number;
}) {
  const logger = createLogger();
  const { supabase, orgId } = await getCoachContext();
  await assertWritableOrg(supabase, orgId);

  const { data, error } = await supabase
    .from('fitness_tests')
    .insert({
      org_id: orgId,
      athlete_id: input.athleteId,
      kind: input.kind,
      tested_on: input.testedOn,
      distance_m: input.distanceM,
      duration_s: input.durationS,
      source: 'manual',
    })
    .select('id')
    .single();

  if (error || !data) {
    throw new ForbiddenError('Não foi possível registrar o teste (verifique vínculo e permissões).');
  }
  logger.info('coach.fitness_test.created', { orgId, testId: data.id });
  return { id: String(data.id) };
}

export async function confirmPaceZoneSet(input: {
  athleteId: string;
  validFrom: string;
  method: 'time_trial' | 'manual';
  testId?: string;
  zones: PaceZone[];
}) {
  const logger = createLogger();
  const { supabase, orgId } = await getCoachContext();
  await assertWritableOrg(supabase, orgId);

  let validatedZones: readonly PaceZone[];
  try {
    validatedZones = manualZoneCalculator.calculate({ zones: input.zones });
  } catch {
    throw new ValidationError('As zonas Z1–Z5 precisam estar em ordem crescente de intensidade sem sobreposição.');
  }

  // Append-only: apenas INSERT (nunca UPDATE/DELETE em pace_zone_sets)
  const { data, error } = await supabase
    .from('pace_zone_sets')
    .insert({
      org_id: orgId,
      athlete_id: input.athleteId,
      valid_from: input.validFrom,
      method: input.method,
      test_id: input.testId ?? null,
      zones: validatedZones,
    })
    .select('id')
    .single();

  if (error || !data) {
    throw new ValidationError('Não foi possível salvar a nova versão de zonas (verifique a data de vigência).');
  }
  logger.info('coach.pace_zone_set.appended', { orgId, zoneSetId: data.id });
  return { id: String(data.id) };
}
