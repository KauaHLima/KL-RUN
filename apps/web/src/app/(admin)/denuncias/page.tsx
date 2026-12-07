import { listOpenContentReports } from '@/modules/reports/service';
import { ModerationQueue } from '@/modules/reports/ui/moderation-queue';

export default async function ReportsModerationPage() {
  const items = await listOpenContentReports().catch(() => []);

  return (
    <main id="main-content" className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Canal de Denúncias</h1>
      </header>
      <ModerationQueue items={items} />
    </main>
  );
}
