import type { WorkoutStatus } from '@/domain/workouts/state-machine';
import type { WorkoutStructureV1 } from '@/domain/workouts/schema';
import type { VersionedPaceZoneSet } from '@/domain/zones/resolve';
import { ValidationError } from '@/lib/errors';
import { getServerSession } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export type WorkoutType =
  | 'easy'
  | 'regenerative'
  | 'fartlek'
  | 'interval'
  | 'tempo'
  | 'long'
  | 'race'
  | 'strength'
  | 'rest';

export interface PlanRecord {
  id: string;
  orgId: string;
  athleteId: string | null;
  coachId: string;
  name: string;
  startsOn: string;
  endsOn: string;
  isTemplate: boolean;
  status: 'draft' | 'published' | 'archived';
}

export interface PlanWeekRecord {
  id: string;
  planId: string;
  weekIndex: number;
  startsOn: string;
  focus: string | null;
}

export interface WorkoutRecord {
  id: string;
  orgId: string;
  planId: string;
  weekId: string | null;
  athleteId: string | null;
  paceZoneSetId: string | null;
  scheduledOn: string;
  type: WorkoutType;
  title: string;
  structure: WorkoutStructureV1;
  plannedDistanceM: number;
  plannedDurationS: number;
  status: WorkoutStatus;
  coachNotes: string | null;
}

export interface StaffActor {
  userId: string;
  orgId: string;
  role: 'owner' | 'coach';
}

export interface PlansRepository {
  getActor(): Promise<StaffActor | null>;
  canOrgWrite(orgId: string): Promise<boolean>;
  isCoachLinkedToAthlete(orgId: string, coachId: string, athleteId: string): Promise<boolean>;
  getPlan(orgId: string, planId: string): Promise<PlanRecord | null>;
  listPlans(orgId: string): Promise<PlanRecord[]>;
  listWeeks(orgId: string, planId: string): Promise<PlanWeekRecord[]>;
  listWorkouts(orgId: string, planId: string): Promise<WorkoutRecord[]>;
  listAthleteZoneSets(orgId: string, athleteId: string): Promise<VersionedPaceZoneSet[]>;
  insertPlan(input: Omit<PlanRecord, 'id'>): Promise<PlanRecord>;
  insertWeeks(orgId: string, planId: string, weeks: { weekIndex: number; startsOn: string; focus?: string | null }[]): Promise<PlanWeekRecord[]>;
  upsertWorkout(input: Omit<WorkoutRecord, 'id'> & { id?: string }): Promise<WorkoutRecord>;
  freezeWorkoutZoneSet(orgId: string, workoutId: string, paceZoneSetId: string | null): Promise<void>;
  updatePlanStatus(orgId: string, planId: string, status: PlanRecord['status']): Promise<void>;
}

export async function createSupabasePlansRepository(): Promise<PlansRepository> {
  const supabase = await createSupabaseServerClient();

  return {
    async getActor() {
      const session = await getServerSession();
      if (
        !session ||
        !session.membership ||
        (session.membership.role !== 'owner' && session.membership.role !== 'coach')
      ) {
        return null;
      }
      return {
        userId: session.user.id,
        orgId: session.membership.orgId,
        role: session.membership.role,
      };
    },

    async canOrgWrite(orgId) {
      const { data } = await supabase
        .from('organizations')
        .select('billing_status')
        .eq('id', orgId)
        .maybeSingle();
      return Boolean(data && data.billing_status !== 'read_only');
    },

    async isCoachLinkedToAthlete(orgId, coachId, athleteId) {
      const { data } = await supabase
        .from('coach_athletes')
        .select('id')
        .eq('org_id', orgId)
        .eq('coach_id', coachId)
        .eq('athlete_id', athleteId)
        .is('ended_at', null)
        .maybeSingle();
      return Boolean(data);
    },

    async getPlan(orgId, planId) {
      const { data } = await supabase
        .from('training_plans')
        .select('*')
        .eq('org_id', orgId)
        .eq('id', planId)
        .maybeSingle();
      if (!data) return null;
      return {
        id: String(data.id),
        orgId: String(data.org_id),
        athleteId: data.athlete_id ? String(data.athlete_id) : null,
        coachId: String(data.coach_id),
        name: String(data.name),
        startsOn: String(data.starts_on),
        endsOn: String(data.ends_on),
        isTemplate: Boolean(data.is_template),
        status: data.status as PlanRecord['status'],
      };
    },

    async listPlans(orgId) {
      const { data } = await supabase
        .from('training_plans')
        .select('*')
        .eq('org_id', orgId)
        .order('starts_on', { ascending: false });
      return (data ?? []).map((p) => ({
        id: String(p.id),
        orgId: String(p.org_id),
        athleteId: p.athlete_id ? String(p.athlete_id) : null,
        coachId: String(p.coach_id),
        name: String(p.name),
        startsOn: String(p.starts_on),
        endsOn: String(p.ends_on),
        isTemplate: Boolean(p.is_template),
        status: p.status as PlanRecord['status'],
      }));
    },

    async listWeeks(orgId, planId) {
      const { data } = await supabase
        .from('plan_weeks')
        .select('*')
        .eq('org_id', orgId)
        .eq('plan_id', planId)
        .order('week_index', { ascending: true });
      return (data ?? []).map((w) => ({
        id: String(w.id),
        planId: String(w.plan_id),
        weekIndex: Number(w.week_index),
        startsOn: String(w.starts_on),
        focus: w.focus ? String(w.focus) : null,
      }));
    },

    async listWorkouts(orgId, planId) {
      const { data } = await supabase
        .from('workouts')
        .select('*')
        .eq('org_id', orgId)
        .eq('plan_id', planId)
        .order('scheduled_on', { ascending: true });
      return (data ?? []).map((w) => ({
        id: String(w.id),
        orgId: String(w.org_id),
        planId: String(w.plan_id),
        weekId: w.week_id ? String(w.week_id) : null,
        athleteId: w.athlete_id ? String(w.athlete_id) : null,
        paceZoneSetId: w.pace_zone_set_id ? String(w.pace_zone_set_id) : null,
        scheduledOn: String(w.scheduled_on),
        type: w.type as WorkoutType,
        title: String(w.title),
        structure: w.structure as WorkoutStructureV1,
        plannedDistanceM: Number(w.planned_distance_m ?? 0),
        plannedDurationS: Number(w.planned_duration_s ?? 0),
        status: w.status as WorkoutStatus,
        coachNotes: w.coach_notes ? String(w.coach_notes) : null,
      }));
    },

    async listAthleteZoneSets(orgId, athleteId) {
      const { data } = await supabase
        .from('pace_zone_sets')
        .select('id, valid_from, method, zones')
        .eq('org_id', orgId)
        .eq('athlete_id', athleteId)
        .order('valid_from', { ascending: false });
      return (data ?? []).map((z) => ({
        id: String(z.id),
        validFrom: String(z.valid_from),
        method: z.method as VersionedPaceZoneSet['method'],
        zones: z.zones as VersionedPaceZoneSet['zones'],
      }));
    },

    async insertPlan(input) {
      const { data, error } = await supabase
        .from('training_plans')
        .insert({
          org_id: input.orgId,
          athlete_id: input.athleteId,
          coach_id: input.coachId,
          name: input.name,
          starts_on: input.startsOn,
          ends_on: input.endsOn,
          is_template: input.isTemplate,
          status: input.status,
        })
        .select('*')
        .single();
      if (error || !data) throw new Error('PLAN_INSERT_FAILED');
      return {
        id: String(data.id),
        orgId: String(data.org_id),
        athleteId: data.athlete_id ? String(data.athlete_id) : null,
        coachId: String(data.coach_id),
        name: String(data.name),
        startsOn: String(data.starts_on),
        endsOn: String(data.ends_on),
        isTemplate: Boolean(data.is_template),
        status: data.status as PlanRecord['status'],
      };
    },

    async insertWeeks(orgId, planId, weeks) {
      if (weeks.length === 0) return [];
      const { data, error } = await supabase
        .from('plan_weeks')
        .insert(
          weeks.map((w) => ({
            org_id: orgId,
            plan_id: planId,
            week_index: w.weekIndex,
            starts_on: w.startsOn,
            focus: w.focus ?? null,
          })),
        )
        .select('*');
      if (error || !data) throw new Error('WEEKS_INSERT_FAILED');
      return data.map((w) => ({
        id: String(w.id),
        planId: String(w.plan_id),
        weekIndex: Number(w.week_index),
        startsOn: String(w.starts_on),
        focus: w.focus ? String(w.focus) : null,
      }));
    },

    async upsertWorkout(input) {
      const payload = {
        ...(input.id ? { id: input.id } : {}),
        org_id: input.orgId,
        plan_id: input.planId,
        week_id: input.weekId,
        athlete_id: input.athleteId,
        pace_zone_set_id: input.paceZoneSetId,
        scheduled_on: input.scheduledOn,
        type: input.type,
        title: input.title,
        structure: input.structure,
        planned_distance_m: input.plannedDistanceM,
        planned_duration_s: input.plannedDurationS,
        status: input.status,
        coach_notes: input.coachNotes,
      };
      const { data, error } = await supabase
        .from('workouts')
        .upsert(payload)
        .select('*')
        .single();
      if (error || !data) {
        const detail = error
          ? `${error.message}${error.code ? ` [${error.code}]` : ''}`
          : 'Resposta vazia do banco de dados.';
        throw new ValidationError(`Não foi possível salvar o treino: ${detail}`);
      }
      return {
        id: String(data.id),
        orgId: String(data.org_id),
        planId: String(data.plan_id),
        weekId: data.week_id ? String(data.week_id) : null,
        athleteId: data.athlete_id ? String(data.athlete_id) : null,
        paceZoneSetId: data.pace_zone_set_id ? String(data.pace_zone_set_id) : null,
        scheduledOn: String(data.scheduled_on),
        type: data.type as WorkoutType,
        title: String(data.title),
        structure: data.structure as WorkoutStructureV1,
        plannedDistanceM: Number(data.planned_distance_m ?? 0),
        plannedDurationS: Number(data.planned_duration_s ?? 0),
        status: data.status as WorkoutStatus,
        coachNotes: data.coach_notes ? String(data.coach_notes) : null,
      };
    },

    async freezeWorkoutZoneSet(orgId, workoutId, paceZoneSetId) {
      const { error } = await supabase
        .from('workouts')
        .update({ pace_zone_set_id: paceZoneSetId })
        .eq('org_id', orgId)
        .eq('id', workoutId);
      if (error) throw new Error('WORKOUT_FREEZE_FAILED');
    },

    async updatePlanStatus(orgId, planId, status) {
      const { error } = await supabase
        .from('training_plans')
        .update({ status })
        .eq('org_id', orgId)
        .eq('id', planId);
      if (error) throw new Error('PLAN_STATUS_FAILED');
    },
  };
}
