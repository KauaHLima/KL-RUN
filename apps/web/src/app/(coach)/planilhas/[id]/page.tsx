import Link from 'next/link';
import { ErrorState } from '@/components/ui/state-panel';
import { createSupabasePlansRepository } from '@/modules/plans/repository';
import { WeeklyCalendar } from '@/modules/plans/ui/weekly-calendar';
import { WorkoutEditor } from '@/modules/plans/ui/workout-editor';

export default async function PlanDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let data: {
    plan: NonNullable<Awaited<ReturnType<Awaited<ReturnType<typeof createSupabasePlansRepository>>['getPlan']>>>;
    workouts: Awaited<ReturnType<Awaited<ReturnType<typeof createSupabasePlansRepository>>['listWorkouts']>>;
    zoneSets: Awaited<ReturnType<Awaited<ReturnType<typeof createSupabasePlansRepository>>['listAthleteZoneSets']>>;
  } | null = null;

  try {
    const repo = await createSupabasePlansRepository();
    const actor = await repo.getActor();
    if (actor) {
      const plan = await repo.getPlan(actor.orgId, id);
      if (plan) {
        const [workouts, zoneSets] = await Promise.all([
          repo.listWorkouts(actor.orgId, plan.id),
          plan.athleteId ? repo.listAthleteZoneSets(actor.orgId, plan.athleteId) : Promise.resolve([]),
        ]);
        data = { plan, workouts, zoneSets };
      }
    }
  } catch {
    data = null;
  }

  if (!data) {
    return (
      <ErrorState
        title="Planilha indisponível"
        description="Não foi possível carregar esta planilha ou você não tem permissão."
      />
    );
  }

  return (
    <div className="space-y-6">
      <header>
        <Link href="/planilhas" className="text-xs text-muted-foreground hover:underline">
          ← Voltar para planilhas
        </Link>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">{data.plan.name}</h1>
      </header>
      <WeeklyCalendar plan={data.plan} workouts={data.workouts} />
      <WorkoutEditor
        planId={data.plan.id}
        defaultDate={data.plan.startsOn}
        paceZones={data.zoneSets[0]?.zones}
        initialWorkout={data.workouts[0] ?? null}
      />
    </div>
  );
}
