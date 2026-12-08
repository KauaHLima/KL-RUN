import messages from '@/messages/pt-BR.json';
import { getServerSession } from '@/lib/auth/session';
import { getOrgBillingOverview } from '@/modules/billing/service';
import { SettingsTabs, type SettingsTabKey } from '@/modules/coach/ui/settings-tabs';

function parseTab(value: string | undefined): SettingsTabKey {
  if (value === 'equipe' || value === 'assinatura' || value === 'geral') {
    return value;
  }
  return 'geral';
}

export default async function CoachSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const [session, resolvedParams] = await Promise.all([getServerSession(), searchParams]);
  const role = session?.membership?.role ?? null;
  const orgId = session?.membership?.orgId ?? null;
  const billingOverview =
    role === 'owner' && orgId ? await getOrgBillingOverview().catch(() => null) : null;

  const initialTab: SettingsTabKey = !orgId
    ? 'equipe'
    : parseTab(resolvedParams.tab);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">
          {messages.pages.coachSettings.title}
        </h1>
      </header>
      <SettingsTabs
        initialTab={initialTab}
        userName={session?.profile.fullName ?? 'Usuário'}
        userEmail={session?.user.email ?? null}
        orgId={orgId}
        orgName={session?.membership?.orgName ?? null}
        role={role}
        billingOverview={billingOverview}
      />
    </div>
  );
}
