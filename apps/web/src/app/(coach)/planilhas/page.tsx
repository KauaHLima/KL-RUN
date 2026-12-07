import messages from '@/messages/pt-BR.json';
import { listCoachDashboardAthletes } from '@/modules/coach/service';
import { createSupabasePlansRepository } from '@/modules/plans/repository';
import { PlansManager } from '@/modules/plans/ui/plans-manager';

export default async function CoachPlansPage() {
  let plans: Awaited<ReturnType<Awaited<ReturnType<typeof createSupabasePlansRepository>>['listPlans']>> = [];
  let athletes: { athleteId: string; fullName: string }[] = [];

  try {
    const repo = await createSupabasePlansRepository();
    const actor = await repo.getActor();
    if (actor) {
      plans = await repo.listPlans(actor.orgId);
    }
    const dash = await listCoachDashboardAthletes();
    athletes = dash.athletes.map((a) => ({ athleteId: a.athleteId, fullName: a.fullName }));
  } catch {
    plans = [];
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">
          {messages.pages.coachPlans.title}
        </h1>
      </header>
      <PlansManager plans={plans} athletes={athletes} />
    </div>
  );
}
