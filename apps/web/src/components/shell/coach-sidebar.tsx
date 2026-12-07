'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ClipboardList,
  MessageSquare,
  Settings,
  Users,
} from 'lucide-react';
import messages from '@/messages/pt-BR.json';
import { cn } from '@/lib/utils';

const items = [
  { href: '/atletas', label: messages.coachNav.athletes, icon: Users },
  { href: '/planilhas', label: messages.coachNav.plans, icon: ClipboardList },
  { href: '/feedbacks', label: messages.coachNav.feedbacks, icon: MessageSquare },
  { href: '/configuracoes', label: messages.coachNav.settings, icon: Settings },
] as const;

export function CoachSidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-full border-b border-border bg-surface md:w-60 md:shrink-0 md:border-r md:border-b-0">
      <nav aria-label={messages.coachNav.label} className="p-3 md:p-4">
        <p className="mb-2 hidden px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground md:block">
          {messages.coachNav.sectionTitle}
        </p>
        <ul className="flex gap-1 overflow-x-auto md:flex-col">
          {items.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <li key={href} className="shrink-0">
                <Link
                  href={href}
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
    </aside>
  );
}
