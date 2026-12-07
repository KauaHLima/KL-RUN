import { getGuardianDashboard } from '@/modules/guardian/service';
import { GuardianDashboard } from '@/modules/guardian/ui/guardian-dashboard';

export default async function GuardianPage() {
  const dependents = await getGuardianDashboard().catch(() => []);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Painel do Responsável</h1>
      </header>
      <GuardianDashboard dependents={dependents} />
    </div>
  );
}
