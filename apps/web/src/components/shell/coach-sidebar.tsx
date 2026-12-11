'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ClipboardList,
  Flame,
  LogOut,
  MessageSquare,
  Settings,
  User,
  Users,
} from 'lucide-react';
import messages from '@/messages/pt-BR.json';
import { cn } from '@/lib/utils';
import { signOutAction } from '@/modules/auth/actions';

const navItems = [
  { href: '/atletas', label: messages.coachNav.athletes, shortLabel: 'Atletas', icon: Users },
  { href: '/planilhas', label: messages.coachNav.plans, shortLabel: 'Planilhas', icon: ClipboardList },
  { href: '/feedbacks', label: messages.coachNav.feedbacks, shortLabel: 'Feedbacks', icon: MessageSquare },
  { href: '/configuracoes', label: messages.coachNav.settings, shortLabel: 'Ajustes', icon: Settings },
] as const;

const desktopSidebarItems = [
  ...navItems.slice(0, 3),
  { href: '/feed', label: 'Feed', icon: Flame },
  { href: '/configuracoes/perfil', label: 'Perfil', icon: User },
  navItems[3],
] as const;

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return (parts[0] ?? 'U').slice(0, 2).toUpperCase();
  return `${parts[0]?.[0] ?? ''}${parts[parts.length - 1]?.[0] ?? ''}`.toUpperCase();
}

/**
 * Sidebar fixa exclusiva de desktop (md: em diante).
 */
export function CoachSidebar({
  userName,
  orgName,
}: {
  userName: string;
  orgName: string | null;
}) {
  const pathname = usePathname();

  return (
    <aside className="hidden md:sticky md:top-14 md:flex md:h-[calc(100vh-3.5rem)] md:w-60 md:shrink-0 md:flex-col md:justify-between md:border-r md:border-border md:bg-surface">
      <nav aria-label={messages.coachNav.label} className="p-4">
        <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {messages.coachNav.sectionTitle}
        </p>
        <ul className="flex flex-col gap-1">
          {desktopSidebarItems.map(({ href, label, icon: Icon }) => {
            const active =
              href === '/configuracoes'
                ? pathname === '/configuracoes'
                : pathname === href || pathname.startsWith(`${href}/`);
            return (
              <li key={href}>
                <Link
                  href={href}
                  prefetch={true}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex items-center gap-2.5 rounded-[var(--radius-md)] px-3 py-2 text-sm font-medium transition-colors',
                    active
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-surface-muted hover:text-foreground',
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="flex flex-col gap-2.5 border-t border-border px-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">{userName}</p>
          <p className="truncate text-xs text-muted-foreground">
            {orgName ?? 'Assessoria pendente'}
          </p>
        </div>
        <form action={signOutAction}>
          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-2 rounded-[var(--radius-md)] border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sair</span>
          </button>
        </form>
      </div>
    </aside>
  );
}

/**
 * Barra inferior fixa exclusiva de mobile (< md), 4 colunas sem scroll horizontal.
 */
export function CoachMobileBottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label={messages.coachNav.label}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="grid w-full grid-cols-4">
        {navItems.map(({ href, shortLabel, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href}>
              <Link
                href={href}
                prefetch={true}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] leading-none transition-colors',
                  active
                    ? 'font-semibold text-primary'
                    : 'font-medium text-muted-foreground hover:text-foreground',
                )}
              >
                {active ? (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 h-0.5 w-8 rounded-full bg-primary"
                  />
                ) : null}
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span className="truncate">{shortLabel}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * Avatar com iniciais + popover de conta no header mobile (< md).
 */
export function CoachMobileUserMenu({
  userName,
  orgName,
}: {
  userName: string;
  orgName: string | null;
}) {
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    function handleOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function handleEsc(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative md:hidden">
      <button
        type="button"
        aria-label="Menu da conta"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface-muted text-xs font-bold text-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
      >
        {getInitials(userName)}
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-56 rounded-[var(--radius-lg)] border border-border bg-surface p-2 shadow-lg"
        >
          <div className="border-b border-border px-2.5 py-2">
            <p className="truncate text-sm font-semibold text-foreground">{userName}</p>
            <p className="truncate text-xs text-muted-foreground">
              {orgName ?? 'Assessoria pendente'}
            </p>
          </div>
          <div className="mt-1 space-y-1">
            <Link
              href="/feed"
              prefetch={true}
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex w-full items-center gap-2 rounded-[var(--radius-md)] px-2.5 py-2 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              <Flame className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Feed</span>
            </Link>
            <Link
              href="/configuracoes/perfil"
              prefetch={true}
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex w-full items-center gap-2 rounded-[var(--radius-md)] px-2.5 py-2 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              <User className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Perfil</span>
            </Link>
            <Link
              href="/configuracoes"
              prefetch={true}
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex w-full items-center gap-2 rounded-[var(--radius-md)] px-2.5 py-2 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              <Settings className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Configurações</span>
            </Link>
            <form action={signOutAction}>
              <button
                type="submit"
                role="menuitem"
                className="flex w-full items-center gap-2 rounded-[var(--radius-md)] px-2.5 py-2 text-xs font-medium text-destructive hover:bg-surface-muted"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sair</span>
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
