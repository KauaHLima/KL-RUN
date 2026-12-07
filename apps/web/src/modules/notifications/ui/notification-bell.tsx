'use client';

import * as React from 'react';
import Link from 'next/link';
import { Bell } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { createSupabaseBrowserClient } from '@/lib/supabase/browser';
import { markNotificationReadAction } from '@/modules/notifications/actions';
import type { NotificationItem } from '@/modules/notifications/service';

export function NotificationBell({
  initialItems,
}: {
  initialItems: NotificationItem[];
}) {
  const [items, setItems] = React.useState<NotificationItem[]>(initialItems);
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    let channel: { unsubscribe: () => void } | null = null;
    try {
      const supabase = createSupabaseBrowserClient();
      const ch = supabase
        .channel('my-notifications')
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'notifications' },
          (payload) => {
            const row = payload.new as Record<string, unknown>;
            const next: NotificationItem = {
              id: String(row.id),
              kind: row.kind as NotificationItem['kind'],
              title: String(row.title ?? 'Cadência'),
              body: String(row.body ?? ''),
              href: row.href ? String(row.href) : null,
              readAt: row.read_at ? String(row.read_at) : null,
              createdAt: String(row.created_at ?? new Date().toISOString()),
            };
            setItems((prev) => [next, ...prev]);
          },
        )
        .subscribe();
      channel = ch;
    } catch {
      // Env Supabase ausente em preview estático
    }
    return () => {
      channel?.unsubscribe();
    };
  }, []);

  const unreadCount = items.filter((i) => !i.readAt).length;

  async function handleMarkRead(id: string) {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, readAt: new Date().toISOString() } : item,
      ),
    );
    await markNotificationReadAction({ id });
  }

  return (
    <div className="relative">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Notificações (${unreadCount} não lidas)`}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unreadCount > 0 ? (
          <span className="absolute top-1.5 right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 tabular-nums text-[10px] font-bold text-white">
            {unreadCount}
          </span>
        ) : null}
      </Button>

      {open ? (
        <div className="absolute right-0 z-40 mt-2 w-72 rounded-[var(--radius-lg)] border border-border bg-surface p-3 shadow-sm">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Notificações
          </p>
          {items.length === 0 ? (
            <p className="py-3 text-xs text-muted-foreground">Nenhuma notificação ainda.</p>
          ) : (
            <ul className="max-h-72 space-y-2 overflow-y-auto text-xs">
              {items.map((item) => (
                <li
                  key={item.id}
                  className={`rounded-[var(--radius-md)] border p-2.5 ${
                    item.readAt ? 'border-border bg-background' : 'border-primary/40 bg-surface-muted/40'
                  }`}
                >
                  <p className="font-semibold">{item.title}</p>
                  <p className="mt-0.5 text-muted-foreground">{item.body}</p>
                  <div className="mt-2 flex items-center justify-between">
                    {item.href ? (
                      <Link href={item.href} onClick={() => setOpen(false)} className="text-primary underline">
                        Abrir
                      </Link>
                    ) : <span />}
                    {!item.readAt ? (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(item.id)}
                        className="text-muted-foreground underline hover:text-foreground"
                      >
                        Marcar lida
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
