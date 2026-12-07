import Link from 'next/link';
import messages from '@/messages/pt-BR.json';
import { ThemeToggle } from '@/components/theme-toggle';

export default function GuardianLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground"
      >
        Pular para o conteúdo principal
      </a>
      <header className="sticky top-0 z-20 border-b border-border bg-surface">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
          <Link href="/responsavel" className="font-display text-base font-bold tracking-tight">
            {messages.brand.name} • Responsável
          </Link>
          <ThemeToggle />
        </div>
      </header>
      <main id="main-content" className="mx-auto max-w-3xl px-4 py-6">
        {children}
      </main>
    </div>
  );
}
