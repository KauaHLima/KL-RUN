import messages from '@/messages/pt-BR.json';
import { ErrorState } from '@/components/ui/state-panel';
import { getOrgBillingOverview } from '@/modules/billing/service';
import { BillingPanel } from '@/modules/billing/ui/billing-panel';

export default async function AdminBillingPage() {
  const overview = await getOrgBillingOverview().catch(() => null);

  return (
    <main id="main-content" className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">
          {messages.pages.adminBilling.title}
        </h1>
      </header>
      {overview ? (
        <BillingPanel overview={overview} />
      ) : (
        <ErrorState
          title="Cobrança restrita ao dono da assessoria"
          description="Apenas o owner da assessoria pode gerenciar a assinatura e visualizar faturas."
        />
      )}
    </main>
  );
}
