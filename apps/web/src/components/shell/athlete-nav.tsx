'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  CalendarDays,
  Home,
  PlusCircle,
  User,
} from 'lucide-react';
import messages from '@/messages/pt-BR.json';
import { cn } from '@/lib/utils';

const items = [
  { href: '/hoje', label: messages.athleteNav.today, icon: Home },
  { href: '/semana', label: messages.athleteNav.week, icon: CalendarDays },
  { href: '/registrar', label: messages.athleteNav.log, icon: PlusCircle },
  { href: '/progresso', label: messages.athleteNav.progress, icon: Activity },
  { href: '/perfil', label: messages.athleteNav.profile, icon: User },
] as const;

export function AthleteNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label={messages.athleteNav.label}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 backdrop-blur"
    >
      <ul className="mx-auto grid max-w-2xl grid-cols-5">
        {items.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition-colors',
                  active
                    ? 'text-primary font-semibold'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
