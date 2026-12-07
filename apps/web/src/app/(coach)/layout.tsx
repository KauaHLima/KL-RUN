import Link from 'next/link';
import messages from '@/messages/pt-BR.json';
import { CoachSidebar } from '@/components/shell/coach-sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export default async function CoachLayout({ children }: { children: React.ReactNode }) {
  let isReadOnly = false;
  try {
    const supabase = await createSupabaseServerClient();
    const { data: authData } = await supabase.auth.getUser();
    if (authData.user) {
      const { data: m } = await supabase
        .from('memberships')
        .select('org_id, organizations:org_id(billing_status)')
        .eq('user_id', authData.user.id)
        .in('role', ['owner', 'coach'])
        .eq('status', 'active')
        .limit(1)
        .maybeSingle();
      const org = Array.isArray(m?.organizations) ? m?.organizations[0] : m?.organizations;
      isReadOnly = Boolean(org && 'billing_status' in org && org.billing_status === 'read_only');
    }
  } catch {
    isReadOnly = false;
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground"
      >
        Pular para o conteúdo principal
      </a>
      <header className="sticky top-0 z-20 border-b border-border bg-surface">
        <div className="flex h-14 items-center justify-between px-4 md:px-6">
          <Link href="/atletas" className="font-display text-base font-bold tracking-tight">
            {messages.brand.name}
          </Link>
          <ThemeToggle />
        </div>
      </header>
      {isReadOnly ? (
        <div role="alert" className="border-b border-destructive/40 bg-destructive/10 px-4 py-2 text-xs font-medium text-destructive">
          Assessoria em modo somente leitura (read_only). A criação e edição do staff estão bloqueadas; atletas mantêm leitura e exportação.{' '}
          <Link href="/cobranca" className="underline font-semibold">Regularizar em Cobrança</Link>
        </div>
      ) : null}
      <div className="flex flex-1 flex-col md:flex-row">
        <CoachSidebar />
        <main id="main-content" className="flex-1 px-4 py-6 md:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
