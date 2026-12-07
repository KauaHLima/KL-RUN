import { describe, expect, it } from 'vitest';
import { ForbiddenError } from '@/lib/errors';
import type {
  PlanRecord,
  PlansRepository,
  PlanWeekRecord,
  StaffActor,
  WorkoutRecord,
} from './repository';
import {
  createTrainingPlan,
  duplicateOrCopyPlan,
  publishTrainingPlan,
  saveStructuredWorkout,
} from './service';

function createInMemoryPlansRepo(opts: {
  actor: StaffActor;
  orgWritable?: boolean;
  linkedAthletes?: string[];
  zoneSets?: { id: string; athleteId: string; validFrom: string }[];
}) {
  let seq = 1;
  const plans = new Map<string, PlanRecord>();
  const weeks: PlanWeekRecord[] = [];
  const workouts = new Map<string, WorkoutRecord>();
  const zoneSets = [...(opts.zoneSets ?? [])];

  const repo: PlansRepository = {
    async getActor() {
      return opts.actor;
    },
    async canOrgWrite() {
      return opts.orgWritable ?? true;
    },
    async isCoachLinkedToAthlete(_orgId, _coachId, athleteId) {
      return (opts.linkedAthletes ?? []).includes(athleteId);
    },
    async getPlan(orgId, planId) {
      const p = plans.get(planId);
      return p && p.orgId === orgId ? p : null;
    },
    async listPlans(orgId) {
      return [...plans.values()].filter((p) => p.orgId === orgId);
    },
    async listWeeks(_orgId, planId) {
      return weeks.filter((w) => w.planId === planId);
    },
    async listWorkouts(orgId, planId) {
      return [...workouts.values()].filter((w) => w.orgId === orgId && w.planId === planId);
    },
    async listAthleteZoneSets(_orgId, athleteId) {
      return zoneSets
        .filter((z) => z.athleteId === athleteId)
        .map((z) => ({
          id: z.id,
          validFrom: z.validFrom,
          method: 'time_trial' as const,
          zones: [
            { z: 1 as const, min_s_km: 360, max_s_km: 390 },
            { z: 2 as const, min_s_km: 330, max_s_km: 359 },
            { z: 3 as const, min_s_km: 300, max_s_km: 329 },
            { z: 4 as const, min_s_km: 270, max_s_km: 299 },
            { z: 5 as const, min_s_km: 240, max_s_km: 269 },
          ],
        }));
    },
    async insertPlan(input) {
      const record: PlanRecord = { ...input, id: `plan-${seq++}` };
      plans.set(record.id, record);
      return record;
    },
    async insertWeeks(_orgId, planId, items) {
      const created = items.map((w) => ({
        id: `week-${seq++}`,
        planId,
        weekIndex: w.weekIndex,
        startsOn: w.startsOn,
        focus: w.focus ?? null,
      }));
      weeks.push(...created);
      return created;
    },
    async upsertWorkout(input) {
      const id = input.id ?? `wo-${seq++}`;
      const record: WorkoutRecord = { ...input, id };
      workouts.set(id, record);
      return record;
    },
    async freezeWorkoutZoneSet(_orgId, workoutId, paceZoneSetId) {
      const existing = workouts.get(workoutId);
      if (existing) {
        workouts.set(workoutId, { ...existing, paceZoneSetId });
      }
    },
    async updatePlanStatus(_orgId, planId, status) {
      const existing = plans.get(planId);
      if (existing) {
        plans.set(planId, { ...existing, status });
      }
    },
  };

  return { repo, plans, workouts, zoneSets };
}

describe('plans service (RN-02, templates, RBAC e read_only)', () => {
  const sampleStructure = {
    version: 1,
    steps: [{ kind: 'work', distance_m: 5000, zone: 2 }],
  };

  it('congela pace_zone_set_id na publicação e exige republicar após edição', async () => {
    const store = createInMemoryPlansRepo({
      actor: { userId: 'coach-1', orgId: 'org-1', role: 'coach' },
      linkedAthletes: ['ath-1'],
      zoneSets: [{ id: 'zs-v1', athleteId: 'ath-1', validFrom: '2026-12-01' }],
    });

    const { plan } = await createTrainingPlan(
      {
        name: 'Base 10K',
        startsOn: '2026-12-07',
        endsOn: '2026-12-20',
        athleteId: 'ath-1',
        isTemplate: false,
      },
      store.repo,
    );

    const { workout } = await saveStructuredWorkout(
      {
        planId: plan.id,
        scheduledOn: '2026-12-08',
        type: 'easy',
        title: 'Rodagem Z2',
        structure: sampleStructure,
      },
      store.repo,
    );

    const published = await publishTrainingPlan({ planId: plan.id }, store.repo);
    expect(published.frozenByWorkout[workout.id]).toBe('zs-v1');

    // Nova versão de zonas posterior não altera o treino já publicado
    store.zoneSets.push({ id: 'zs-v2', athleteId: 'ath-1', validFrom: '2026-12-08' });
    expect(store.workouts.get(workout.id)?.paceZoneSetId).toBe('zs-v1');

    // Editar treino publicado devolve plano para draft e pede republicação
    const edited = await saveStructuredWorkout(
      {
        id: workout.id,
        planId: plan.id,
        scheduledOn: '2026-12-08',
        type: 'easy',
        title: 'Rodagem Z2 ajustada',
        structure: sampleStructure,
      },
      store.repo,
    );
    expect(edited.requiresRepublish).toBe(true);
    expect(store.plans.get(plan.id)?.status).toBe('draft');
  });

  it('copia modelo (is_template) para atleta deslocando datas como rascunho', async () => {
    const store = createInMemoryPlansRepo({
      actor: { userId: 'coach-1', orgId: 'org-1', role: 'coach' },
      linkedAthletes: ['ath-2'],
    });

    const { plan: template } = await createTrainingPlan(
      {
        name: 'Modelo 5K',
        startsOn: '2026-12-01',
        endsOn: '2026-12-14',
        athleteId: null,
        isTemplate: true,
      },
      store.repo,
    );

    await saveStructuredWorkout(
      {
        planId: template.id,
        scheduledOn: '2026-12-03',
        type: 'interval',
        title: 'Tiros 400m',
        structure: sampleStructure,
      },
      store.repo,
    );

    const copied = await duplicateOrCopyPlan(
      {
        sourcePlanId: template.id,
        targetAthleteId: 'ath-2',
        newName: '5K Atleta 2',
        newStartsOn: '2026-12-11',
      },
      store.repo,
    );

    expect(copied.plan.isTemplate).toBe(false);
    expect(copied.plan.athleteId).toBe('ath-2');
    expect(copied.plan.status).toBe('draft');
    expect(copied.copiedWorkouts).toBe(1);

    const targetWorkouts = await store.repo.listWorkouts('org-1', copied.plan.id);
    expect(targetWorkouts[0]?.scheduledOn).toBe('2026-12-13');
    expect(targetWorkouts[0]?.paceZoneSetId).toBeNull();
  });

  it('bloqueia treinador sem vínculo ao atleta', async () => {
    const store = createInMemoryPlansRepo({
      actor: { userId: 'coach-1', orgId: 'org-1', role: 'coach' },
      linkedAthletes: ['ath-1'],
    });

    await expect(
      createTrainingPlan(
        {
          name: 'Indevido',
          startsOn: '2026-12-07',
          endsOn: '2026-12-14',
          athleteId: 'ath-other',
          isTemplate: false,
        },
        store.repo,
      ),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('bloqueia escrita do staff quando org_can_write é falso (read_only)', async () => {
    const store = createInMemoryPlansRepo({
      actor: { userId: 'owner-1', orgId: 'org-1', role: 'owner' },
      orgWritable: false,
      linkedAthletes: ['ath-1'],
    });

    await expect(
      createTrainingPlan(
        {
          name: 'Bloqueado em read_only',
          startsOn: '2026-12-07',
          endsOn: '2026-12-14',
          athleteId: 'ath-1',
          isTemplate: false,
        },
        store.repo,
      ),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});
