import Link from 'next/link';
import { redirect } from 'next/navigation';
import { KloopLogo } from '@/components/brand/kloop-logo';
import { ThemeToggle } from '@/components/theme-toggle';
import { getServerSession, resolveRoleHome } from '@/lib/auth/session';

export default async function HomePage() {
  const session = await getServerSession();
  if (session) {
    redirect(resolveRoleHome(session.membership?.role ?? null));
  }

  return (
    <main className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <KloopLogo size="md" />
          <ThemeToggle />
        </div>
      </header>

      <section className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-4 py-16 text-center sm:px-6">
        <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">
          Gestão de treinos para assessorias de corrida
        </h1>
        <p className="mt-4 max-w-lg text-base text-muted-foreground sm:text-lg">
          Prescreva planilhas estruturadas, acompanhe a aderência dos atletas e centralize feedbacks
          em um só lugar.
        </p>

        <div className="mt-8 flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
          <Link
            href="/login"
            prefetch={true}
            className="inline-flex h-11 items-center justify-center rounded-[var(--radius-md)] bg-primary px-6 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Entrar
          </Link>
          <Link
            href="/cadastro"
            prefetch={true}
            className="inline-flex h-11 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface px-6 text-sm font-semibold text-foreground transition-colors hover:bg-surface-muted"
          >
            Criar conta para assessoria
          </Link>
        </div>
      </section>
    </main>
  );
}
