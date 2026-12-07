import { generatePlanWeekDates } from '@/domain/workouts/preview';
import {
  workoutStructureV1Schema,
  type WorkoutStructureV1,
} from '@/domain/workouts/schema';
import { calculateWorkoutTotals } from '@/domain/workouts/totals';
import { resolveEffectiveZoneSet } from '@/domain/zones/resolve';
import { ForbiddenError, NotFoundError, ValidationError } from '@/lib/errors';
import { createLogger } from '@/lib/logger';
import {
  createSupabasePlansRepository,
  type PlanRecord,
  type PlansRepository,
  type StaffActor,
  type WorkoutType,
} from './repository';

function shiftIsoDate(isoDate: string, diffDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, (d ?? 1) + diffDays));
  return dt.toISOString().slice(0, 10);
}

function diffIsoDays(fromIso: string, toIso: string): number {
  const [fy, fm, fd] = fromIso.split('-').map(Number);
  const [ty, tm, td] = toIso.split('-').map(Number);
  const a = Date.UTC(fy ?? 1970, (fm ?? 1) - 1, fd ?? 1);
  const b = Date.UTC(ty ?? 1970, (tm ?? 1) - 1, td ?? 1);
  return Math.round((b - a) / 86_400_000);
}

async function authorizeStaffWrite(
  repo: PlansRepository,
  athleteId: string | null,
): Promise<StaffActor> {
  const actor = await repo.getActor();
  if (!actor) throw new ForbiddenError();

  const writable = await repo.canOrgWrite(actor.orgId);
  if (!writable) {
    throw new ForbiddenError('Assessoria em modo somente leitura. Escrita bloqueada.');
  }

  if (athleteId && actor.role === 'coach') {
    const linked = await repo.isCoachLinkedToAthlete(actor.orgId, actor.userId, athleteId);
    if (!linked) {
      throw new ForbiddenError('Você não tem vínculo ativo com este atleta.');
    }
  }

  return actor;
}

export async function createTrainingPlan(
  input: {
    name: string;
    startsOn: string;
    endsOn: string;
    athleteId: string | null;
    isTemplate: boolean;
  },
  repo?: PlansRepository,
) {
  const r = repo ?? (await createSupabasePlansRepository());
  const targetAthleteId = input.isTemplate ? null : input.athleteId;
  const actor = await authorizeStaffWrite(r, targetAthleteId);

  const weekSlots = generatePlanWeekDates(input.startsOn, input.endsOn);
  if (weekSlots.length === 0) {
    throw new ValidationError('A data de término deve ser igual ou posterior ao início.');
  }

  const plan = await r.insertPlan({
    orgId: actor.orgId,
    athleteId: targetAthleteId,
    coachId: actor.userId,
    name: input.name.trim(),
    startsOn: input.startsOn,
    endsOn: input.endsOn,
    isTemplate: input.isTemplate,
    status: 'draft',
  });

  const weeks = await r.insertWeeks(actor.orgId, plan.id, weekSlots);
  createLogger().info('plans.created', { orgId: actor.orgId, planId: plan.id });
  return { plan, weeks };
}

export async function saveStructuredWorkout(
  input: {
    id?: string;
    planId: string;
    weekId?: string | null;
    scheduledOn: string;
    type: WorkoutType;
    title: string;
    structure: unknown;
    coachNotes?: string | null;
  },
  repo?: PlansRepository,
) {
  const r = repo ?? (await createSupabasePlansRepository());
  const actor = await r.getActor();
  if (!actor) throw new ForbiddenError();

  const plan = await r.getPlan(actor.orgId, input.planId);
  if (!plan) throw new NotFoundError('Planilha não encontrada.');

  await authorizeStaffWrite(r, plan.athleteId);

  const parsed = workoutStructureV1Schema.safeParse(input.structure);
  if (!parsed.success) {
    throw new ValidationError('Estrutura de treino inválida.');
  }

  const zoneSets = plan.athleteId
    ? await r.listAthleteZoneSets(actor.orgId, plan.athleteId)
    : [];
  const effectiveZones = resolveEffectiveZoneSet(zoneSets, input.scheduledOn);
  const totals = calculateWorkoutTotals(parsed.data, effectiveZones?.zones);

  const workout = await r.upsertWorkout({
    id: input.id,
    orgId: actor.orgId,
    planId: plan.id,
    weekId: input.weekId ?? null,
    athleteId: plan.athleteId,
    paceZoneSetId: null,
    scheduledOn: input.scheduledOn,
    type: input.type,
    title: input.title.trim(),
    structure: parsed.data as WorkoutStructureV1,
    plannedDistanceM: totals.plannedDistanceM,
    plannedDurationS: totals.plannedDurationS,
    status: 'planned',
    coachNotes: input.coachNotes ?? null,
  });

  const requiresRepublish = plan.status === 'published';
  if (requiresRepublish) {
    await r.updatePlanStatus(actor.orgId, plan.id, 'draft');
  }

  return {
    workout,
    requiresRepublish,
    notifyAthleteOnRepublish: requiresRepublish,
  };
}

export async function publishTrainingPlan(
  input: { planId: string },
  repo?: PlansRepository,
) {
  const r = repo ?? (await createSupabasePlansRepository());
  const actor = await r.getActor();
  if (!actor) throw new ForbiddenError();

  const plan = await r.getPlan(actor.orgId, input.planId);
  if (!plan) throw new NotFoundError('Planilha não encontrada.');
  if (plan.isTemplate || !plan.athleteId) {
    throw new ValidationError('Modelos precisam ser copiados para um atleta antes de publicar.');
  }

  await authorizeStaffWrite(r, plan.athleteId);

  const [workouts, zoneSets] = await Promise.all([
    r.listWorkouts(actor.orgId, plan.id),
    r.listAthleteZoneSets(actor.orgId, plan.athleteId),
  ]);

  const frozenByWorkout: Record<string, string | null> = {};
  for (const workout of workouts) {
    const effective = resolveEffectiveZoneSet(zoneSets, workout.scheduledOn);
    const zoneSetId = effective?.id ?? null;
    await r.freezeWorkoutZoneSet(actor.orgId, workout.id, zoneSetId);
    frozenByWorkout[workout.id] = zoneSetId;
  }

  await r.updatePlanStatus(actor.orgId, plan.id, 'published');
  createLogger().info('plans.published', {
    orgId: actor.orgId,
    planId: plan.id,
    workoutsCount: workouts.length,
  });

  return { planId: plan.id, frozenByWorkout };
}

export async function duplicateOrCopyPlan(
  input: {
    sourcePlanId: string;
    targetAthleteId: string | null;
    newName: string;
    newStartsOn: string;
    asTemplate?: boolean;
  },
  repo?: PlansRepository,
): Promise<{ plan: PlanRecord; copiedWorkouts: number }> {
  const r = repo ?? (await createSupabasePlansRepository());
  const actor = await r.getActor();
  if (!actor) throw new ForbiddenError();

  const source = await r.getPlan(actor.orgId, input.sourcePlanId);
  if (!source) throw new NotFoundError('Planilha de origem não encontrada.');

  const isTemplate = Boolean(input.asTemplate);
  const targetAthleteId = isTemplate ? null : input.targetAthleteId;
  await authorizeStaffWrite(r, targetAthleteId);

  const shiftDays = diffIsoDays(source.startsOn, input.newStartsOn);
  const newEndsOn = shiftIsoDate(source.endsOn, shiftDays);

  const [sourceWeeks, sourceWorkouts] = await Promise.all([
    r.listWeeks(actor.orgId, source.id),
    r.listWorkouts(actor.orgId, source.id),
  ]);

  const newPlan = await r.insertPlan({
    orgId: actor.orgId,
    athleteId: targetAthleteId,
    coachId: actor.userId,
    name: input.newName.trim(),
    startsOn: input.newStartsOn,
    endsOn: newEndsOn,
    isTemplate,
    status: 'draft',
  });

  const newWeeks = await r.insertWeeks(
    actor.orgId,
    newPlan.id,
    sourceWeeks.map((w) => ({
      weekIndex: w.weekIndex,
      startsOn: shiftIsoDate(w.startsOn, shiftDays),
      focus: w.focus,
    })),
  );

  const weekMap = new Map<string, string>();
  sourceWeeks.forEach((sw, idx) => {
    const nw = newWeeks[idx];
    if (nw) weekMap.set(sw.id, nw.id);
  });

  for (const w of sourceWorkouts) {
    await r.upsertWorkout({
      orgId: actor.orgId,
      planId: newPlan.id,
      weekId: w.weekId ? (weekMap.get(w.weekId) ?? null) : null,
      athleteId: targetAthleteId,
      paceZoneSetId: null, // será congelado na publicação do plano destino
      scheduledOn: shiftIsoDate(w.scheduledOn, shiftDays),
      type: w.type,
      title: w.title,
      structure: w.structure,
      plannedDistanceM: w.plannedDistanceM,
      plannedDurationS: w.plannedDurationS,
      status: 'planned',
      coachNotes: w.coachNotes,
    });
  }

  return { plan: newPlan, copiedWorkouts: sourceWorkouts.length };
}
