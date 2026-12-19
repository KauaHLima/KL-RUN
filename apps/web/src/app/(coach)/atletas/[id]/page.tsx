import Link from 'next/link';
import { KloopCopilotDrawer } from '@/components/KloopCopilotDrawer';
import { ErrorState } from '@/components/ui/state-panel';
import { PaceZonesTable } from '@/components/workouts/pace-zones-table';
import { getAthleteProfileDetail } from '@/modules/coach/service';
import { AthleteDetailTabs } from '@/modules/coach/ui/athlete-detail-tabs';

export default async function AthleteDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let detail: Awaited<ReturnType<typeof getAthleteProfileDetail>> | null = null;
  try {
    detail = await getAthleteProfileDetail(id);
  } catch {
    detail = null;
  }

  if (!detail) {
    return (
      <ErrorState
        title="Atleta indisponível"
        description="Não foi possível carregar esta ficha ou você não tem vínculo ativo com este atleta."
      />
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Link href="/atletas" className="text-xs text-muted-foreground hover:underline">
            ← Voltar para atletas
          </Link>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">{detail.fullName}</h1>
        </div>
        <KloopCopilotDrawer athleteId={id} athleteName={detail.fullName} role="coach" />
      </header>
      <PaceZonesTable records={detail.personalRecords} />
      <AthleteDetailTabs detail={detail} />
    </div>
  );
}
