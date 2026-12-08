'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  CalendarDays,
  Home,
  Plus,
  User,
} from 'lucide-react';
import messages from '@/messages/pt-BR.json';
import { cn } from '@/lib/utils';

const leftItems = [
  { href: '/hoje', label: 'Hoje', icon: Home },
  { href: '/semana', label: 'Planilha', icon: CalendarDays },
] as const;

const rightItems = [
  { href: '/progresso', label: 'Progresso', icon: Activity },
  { href: '/perfil', label: 'Perfil', icon: User },
] as const;

export function AthleteNav() {
  const pathname = usePathname();
  const logActive = pathname === '/registrar' || pathname.startsWith('/registrar/');

  const renderTab = ({ href, label, icon: Icon }: (typeof leftItems)[number] | (typeof rightItems)[number]) => {
    const active = pathname === href || pathname.startsWith(`${href}/`);
    return (
      <li key={href}>
        <Link
          href={href}
          prefetch={true}
          aria-current={active ? 'page' : undefined}
          className={cn(
            'flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition-colors',
            active
              ? 'font-semibold text-primary'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
          <span>{label}</span>
        </Link>
      </li>
    );
  };

  return (
    <nav
      aria-label={messages.athleteNav.label}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 backdrop-blur"
    >
      <ul className="mx-auto grid max-w-2xl grid-cols-5 items-center">
        {leftItems.map(renderTab)}
        <li className="flex justify-center">
          <Link
            href="/registrar"
            prefetch={true}
            aria-label="Registrar corrida"
            aria-current={logActive ? 'page' : undefined}
            className="flex h-11 w-11 -translate-y-1.5 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-md transition-transform hover:scale-105"
          >
            <Plus className="h-5 w-5 stroke-[2.5]" aria-hidden="true" />
          </Link>
        </li>
        {rightItems.map(renderTab)}
      </ul>
    </nav>
  );
}
