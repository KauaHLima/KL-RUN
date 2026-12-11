import Link from 'next/link';
import { KloopLogo } from '@/components/brand/kloop-logo';
import { AthleteNav } from '@/components/shell/athlete-nav';
import { ThemeToggle } from '@/components/theme-toggle';
import { listMyNotifications } from '@/modules/notifications/service';
import { NotificationBell } from '@/modules/notifications/ui/notification-bell';

export default async function AthleteLayout({ children }: { children: React.ReactNode }) {
  const notifications = await listMyNotifications().catch(() => []);

  return (
    <div className="min-h-screen bg-background pb-20 text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground"
      >
        Pular para o conteúdo principal
      </a>
      <header className="sticky top-0 z-20 border-b border-border bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4">
          <Link href="/hoje" prefetch={true} className="inline-flex items-center">
            <KloopLogo size="sm" />
          </Link>
          <div className="flex items-center gap-1.5">
            <Link
              href="/feed"
              prefetch={true}
              className="rounded-[var(--radius-md)] px-2.5 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
            >
              Feed
            </Link>
            <NotificationBell initialItems={notifications} />
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main id="main-content" className="mx-auto max-w-2xl px-4 py-6">
        {children}
      </main>
      <AthleteNav />
    </div>
  );
}
