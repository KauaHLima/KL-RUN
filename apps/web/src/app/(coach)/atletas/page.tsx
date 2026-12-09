import { listCoachDashboardAthletes } from '@/modules/coach/service';
import { AthletesDashboard } from '@/modules/coach/ui/athletes-dashboard';

export const dynamic = 'force-dynamic';

export default async function CoachAthletesPage() {
  const { orgId, athletes, pendingRequests } = await listCoachDashboardAthletes().catch(() => ({
    orgId: null,
    athletes: [],
    pendingRequests: [],
  }));

  return (
    <AthletesDashboard
      orgId={orgId}
      athletes={athletes}
      pendingRequests={pendingRequests}
    />
  );
}
