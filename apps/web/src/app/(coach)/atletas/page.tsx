import { listCoachDashboardAthletes } from '@/modules/coach/service';
import { AthletesDashboard } from '@/modules/coach/ui/athletes-dashboard';

export default async function CoachAthletesPage() {
  const { orgId, athletes } = await listCoachDashboardAthletes().catch(() => ({
    orgId: null,
    athletes: [],
  }));

  return <AthletesDashboard orgId={orgId} athletes={athletes} />;
}
