import messages from '@/messages/pt-BR.json';
import { listCoachDashboardAthletes } from '@/modules/coach/service';
import { AthletesDashboard } from '@/modules/coach/ui/athletes-dashboard';

export default async function CoachAthletesPage() {
  const { orgId, athletes } = await listCoachDashboardAthletes().catch(() => ({
    orgId: null,
    athletes: [],
  }));

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">
          {messages.pages.coachAthletes.title}
        </h1>
      </header>
      <AthletesDashboard orgId={orgId} athletes={athletes} />
    </div>
  );
}
