import { listCoachDashboardAthletes } from '@/modules/coach/service';
import { createSupabasePlansRepository } from '@/modules/plans/repository';
import { PlansManager } from '@/modules/plans/ui/plans-manager';

export default async function CoachPlansPage() {
  let plans: Awaited<ReturnType<Awaited<ReturnType<typeof createSupabasePlansRepository>>['listPlans']>> = [];
  let athletes: { athleteId: string; fullName: string }[] = [];

  try {
    const repo = await createSupabasePlansRepository();
    const actor = await repo.getActor();
    const [loadedPlans, dash] = await Promise.all([
      actor ? repo.listPlans(actor.orgId) : Promise.resolve([]),
      listCoachDashboardAthletes(),
    ]);
    plans = loadedPlans;
    athletes = dash.athletes.map((a) => ({ athleteId: a.athleteId, fullName: a.fullName }));
  } catch {
    plans = [];
  }

  return <PlansManager plans={plans} athletes={athletes} />;
}
