import { redirect } from 'next/navigation';
import { KloopMark } from '@/components/brand/kloop-logo';
import { ThemeToggle } from '@/components/theme-toggle';
import { getServerSession, resolveRoleHome } from '@/lib/auth/session';
import { OnboardingForm } from '@/modules/auth/ui/onboarding-form';

export default async function OnboardingPage() {
  const session = await getServerSession();
  if (!session) {
    redirect('/login');
  }

  if (session.membership) {
    redirect(resolveRoleHome(session.membership.role));
  }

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
          <h1 className="text-2xl font-bold tracking-tight">Configure sua assessoria</h1>
          <p className="text-sm text-muted-foreground">
            Falta apenas um passo para liberar o seu painel no KLOOP como dono da assessoria.
          </p>
        </div>
        <OnboardingForm
          initialFullName={session.profile.fullName}
          userEmail={session.user.email}
        />
      </main>
    </div>
  );
}
