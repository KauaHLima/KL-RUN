import Link from 'next/link';
import messages from '@/messages/pt-BR.json';
import { ThemeToggle } from '@/components/theme-toggle';

const adminLinks = [
  { href: '/assessoria', label: 'Assessoria' },
  { href: '/atletas', label: 'Atletas' },
  { href: '/planilhas', label: 'Planilhas' },
  { href: '/cobranca', label: 'Cobrança' },
  { href: '/parceiros', label: 'Parceiros' },
  { href: '/denuncias', label: 'Denúncias' },
] as const;

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground"
      >
        Pular para o conteúdo principal
      </a>
      <header className="sticky top-0 z-20 border-b border-border bg-surface">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4">
          <Link href="/assessoria" className="font-display text-base font-bold tracking-tight">
            {messages.brand.name}
          </Link>
          <nav aria-label="Navegação da assessoria" className="flex items-center gap-1 overflow-x-auto">
            {adminLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="shrink-0 rounded-[var(--radius-md)] px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-surface-muted hover:text-foreground"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <ThemeToggle />
        </div>
      </header>
      {children}
    </div>
  );
}
