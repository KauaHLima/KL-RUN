import { ErrorState } from '@/components/ui/state-panel';
import { getSuperAdminOverview } from '@/modules/super-admin/service';
import { SuperAdminPanel } from '@/modules/super-admin/ui/super-admin-panel';

export default async function SuperAdminPage() {
  const data = await getSuperAdminOverview().catch(() => null);

  if (!data) {
    return (
      <main id="main-content" className="mx-auto max-w-3xl px-4 py-10">
        <ErrorState
          title="Acesso restrito"
          description="Esta área é exclusiva do super admin configurado no servidor."
        />
      </main>
    );
  }

  return (
    <main id="main-content" className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Super Admin — Cadência</h1>
      </header>
      <SuperAdminPanel
        totalActiveAthletes={data.totalActiveAthletes}
        totalCompletedWorkouts={data.totalCompletedWorkouts}
        organizations={data.organizations}
      />
    </main>
  );
}
