import Link from 'next/link';
import { KloopLogo } from '@/components/brand/kloop-logo';
import {
  CoachMobileBottomNav,
  CoachMobileUserMenu,
  CoachSidebar,
} from '@/components/shell/coach-sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { getServerSession } from '@/lib/auth/session';

export default async function CoachLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession();
  const isReadOnly = session?.membership?.billingStatus === 'read_only';
  const userName = session?.profile.fullName ?? 'Usuário';
  const orgName = session?.membership?.orgName ?? null;

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground"
      >
        Pular para o conteúdo principal
      </a>
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
        <div className="flex h-14 items-center justify-between px-4 md:px-6">
          <Link href="/atletas" prefetch={true} className="inline-flex items-center">
            <KloopLogo size="sm" />
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <CoachMobileUserMenu userName={userName} orgName={orgName} />
          </div>
        </div>
      </header>
      {isReadOnly ? (
        <div
          role="alert"
          className="border-b border-destructive/40 bg-destructive/10 px-4 py-2 text-xs font-medium text-destructive"
        >
          Assessoria em modo somente leitura (read_only). A criação e edição do staff estão
          bloqueadas; atletas mantêm leitura e exportação.{' '}
          <Link
            href="/configuracoes?tab=assinatura"
            prefetch={true}
            className="font-semibold underline"
          >
            Regularizar em Assinatura
          </Link>
        </div>
      ) : null}
      <div className="flex flex-1 flex-col md:flex-row">
        <CoachSidebar userName={userName} orgName={orgName} />
        <main
          id="main-content"
          className="flex-1 px-4 pt-6 pb-[calc(5rem+env(safe-area-inset-bottom))] md:px-8 md:pb-8"
        >
          {children}
        </main>
      </div>
      <CoachMobileBottomNav />
    </div>
  );
}
