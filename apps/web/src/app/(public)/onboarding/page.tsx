import { redirect } from 'next/navigation';
import { KloopMark } from '@/components/brand/kloop-logo';
import { ThemeToggle } from '@/components/theme-toggle';
import { getServerSession, resolveRoleHome } from '@/lib/auth/session';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { OnboardingForm } from '@/modules/auth/ui/onboarding-form';

export const dynamic = 'force-dynamic';

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const [session, params] = await Promise.all([getServerSession(), searchParams]);
  if (!session) {
    redirect('/login');
  }

  if (session.membership) {
    redirect(resolveRoleHome(session.membership.role));
  }

  // Verifica se o atleta já enviou solicitação pendente (status = 'inactive')
  let pendingOrgName: string | null = null;
  try {
    const admin = createSupabaseAdminClient();
    const { data: pending } = await admin
      .from('memberships')
      .select('org_id, organizations:org_id(name)')
      .eq('user_id', session.user.id)
      .eq('role', 'athlete')
      .eq('status', 'inactive')
      .limit(1)
      .maybeSingle();

    if (pending) {
      const orgRaw = Array.isArray(pending.organizations)
        ? pending.organizations[0]
        : pending.organizations;
      pendingOrgName =
        orgRaw && typeof orgRaw === 'object' && 'name' in orgRaw
          ? String(orgRaw.name)
          : 'sua assessoria';
    }
  } catch {
    pendingOrgName = null;
  }

  const initialMode = params.mode === 'athlete' ? 'athlete' : 'owner';

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-14 max-w-md items-center justify-end px-4">
          <ThemeToggle />
        </div>
      </header>
      <main id="main-content" className="mx-auto max-w-md px-4 py-10">
        <div className="mb-6 flex flex-col gap-2.5">
          <KloopMark size={38} className="h-9 w-auto" />
          <h1 className="text-2xl font-bold tracking-tight">
            {pendingOrgName
              ? 'Solicitação enviada'
              : initialMode === 'athlete'
                ? 'Qual é a sua assessoria?'
                : 'Configure sua assessoria'}
          </h1>
          <p className="text-sm text-muted-foreground">
            {pendingOrgName
              ? `Aguardando aprovação da assessoria ${pendingOrgName}.`
              : 'Escolha se você quer entrar em uma assessoria como atleta ou criar sua própria assessoria.'}
          </p>
        </div>
        <OnboardingForm
          initialFullName={session.profile.fullName}
          userEmail={session.user.email}
          initialMode={initialMode}
          initialPendingOrgName={pendingOrgName}
        />
      </main>
    </div>
  );
}
