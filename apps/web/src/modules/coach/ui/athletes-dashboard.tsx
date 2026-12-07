'use client';

import * as React from 'react';
import Link from 'next/link';
import messages from '@/messages/pt-BR.json';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/state-panel';
import { createInvitationAction } from '@/modules/organizations/actions';
import type { DashboardAthleteRow } from '@/modules/coach/service';

type FilterMode = 'all' | 'pending_feedback' | 'low_adherence' | 'inactive_days';

function daysSinceIso(iso: string | null, nowMs: number): number {
  if (!iso) return Number.POSITIVE_INFINITY;
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return Number.POSITIVE_INFINITY;
  return Math.floor((nowMs - ts) / 86_400_000);
}

function formatPtBrDate(iso: string | null): string {
  if (!iso) return 'Sem atividade';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(dt);
}

export function AthletesDashboard({
  orgId,
  athletes,
}: {
  orgId: string | null;
  athletes: DashboardAthleteRow[];
}) {
  const [query, setQuery] = React.useState('');
  const [filter, setFilter] = React.useState<FilterMode>('all');
  const [inactiveDays, setInactiveDays] = React.useState(7);
  const [mountNowMs] = React.useState(() => Date.now());
  const [inviteEmail, setInviteEmail] = React.useState('');
  const [inviteUrl, setInviteUrl] = React.useState<string | null>(null);
  const [inviteError, setInviteError] = React.useState<string | null>(null);
  const [inviting, setInviting] = React.useState(false);

  const overallAdherence = React.useMemo(() => {
    if (athletes.length === 0) return 0;
    const sum = athletes.reduce((acc, a) => acc + a.adherencePercent, 0);
    return Math.round(sum / athletes.length);
  }, [athletes]);

  const totalPendingFeedbacks = React.useMemo(
    () => athletes.reduce((acc, a) => acc + a.pendingFeedbacksCount, 0),
    [athletes],
  );

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return athletes.filter((a) => {
      if (q && !a.fullName.toLowerCase().includes(q)) return false;
      if (filter === 'pending_feedback' && a.pendingFeedbacksCount === 0) return false;
      if (filter === 'low_adherence' && a.adherencePercent >= 70) return false;
      if (filter === 'inactive_days' && daysSinceIso(a.lastActivityAt, mountNowMs) < inactiveDays) {
        return false;
      }
      return true;
    });
  }, [athletes, query, filter, inactiveDays, mountNowMs]);

  async function handleInvite(event: React.FormEvent) {
    event.preventDefault();
    if (!orgId) return;
    setInviting(true);
    setInviteError(null);
    setInviteUrl(null);
    const res = await createInvitationAction({ orgId, email: inviteEmail, role: 'athlete' });
    setInviting(false);
    if (!res.ok) {
      setInviteError(res.message);
      return;
    }
    setInviteUrl(res.data?.inviteUrl ?? null);
    setInviteEmail('');
  }

  return (
    <div className="space-y-6">
      {orgId ? (
        <section className="rounded-[var(--radius-lg)] border border-border bg-surface p-4">
          <h2 className="text-sm font-semibold">{messages.org.inviteAthleteTitle}</h2>
          <form onSubmit={handleInvite} className="mt-3 flex flex-col gap-2 sm:flex-row">
            <label htmlFor="dash-invite-email" className="sr-only">
              {messages.org.inviteEmailLabel}
            </label>
            <input
              id="dash-invite-email"
              type="email"
              required
              placeholder={messages.org.inviteEmailLabel}
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              className="h-10 flex-1 rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
            />
            <Button type="submit" disabled={inviting} size="md">
              {inviting ? messages.auth.submitting : messages.org.inviteButton}
            </Button>
          </form>
          {inviteError ? (
            <p role="alert" className="mt-2 text-xs text-destructive">{inviteError}</p>
          ) : null}
          {inviteUrl ? (
            <p className="mt-2 break-all rounded bg-background p-2 font-mono text-xs">{inviteUrl}</p>
          ) : null}
        </section>
      ) : null}

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-[var(--radius-lg)] border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground">Adesão geral da equipe</p>
          <p className="mt-1 font-display text-xl font-bold tabular-nums">{overallAdherence}%</p>
        </div>
        <div className="rounded-[var(--radius-lg)] border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground">Feedbacks pendentes</p>
          <p className="mt-1 font-display text-xl font-bold tabular-nums">{totalPendingFeedbacks}</p>
        </div>
        <div className="col-span-2 rounded-[var(--radius-lg)] border border-border bg-surface p-4 sm:col-span-1">
          <label htmlFor="inactive-days-n" className="block text-xs text-muted-foreground">
            Alerta sem atividade (dias)
          </label>
          <input
            id="inactive-days-n"
            type="number"
            min={1}
            max={90}
            value={inactiveDays}
            onChange={(e) => setInactiveDays(Math.max(1, Number(e.target.value)))}
            className="mt-1 h-8 w-24 rounded border border-border bg-background px-2 text-sm tabular-nums"
          />
        </div>
      </section>

      <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex-1">
          <label htmlFor="athlete-search" className="sr-only">Buscar atleta</label>
          <input
            id="athlete-search"
            type="search"
            placeholder="Buscar atleta por nome..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-10 w-full rounded-[var(--radius-md)] border border-border bg-surface px-3 text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtros de atletas">
          {(
            [
              ['all', 'Todos'],
              ['pending_feedback', 'Feedback pendente'],
              ['low_adherence', 'Adesão < 70%'],
              ['inactive_days', `Sem atividade >= ${inactiveDays}d`],
            ] as const
          ).map(([id, label]) => (
            <Button
              key={id}
              type="button"
              size="sm"
              variant={filter === id ? 'primary' : 'outline'}
              onClick={() => setFilter(id)}
            >
              {label}
            </Button>
          ))}
        </div>
      </section>

      {filtered.length === 0 ? (
        <EmptyState
          title={messages.pages.coachAthletes.emptyTitle}
          description={messages.pages.coachAthletes.emptyDescription}
        />
      ) : (
        <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-border bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-surface-muted/60 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Atleta</th>
                <th className="px-4 py-3">Adesão semanal</th>
                <th className="px-4 py-3">Feedbacks pendentes</th>
                <th className="px-4 py-3">Última atividade</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((a) => (
                <tr key={a.athleteId} className="hover:bg-surface-muted/40">
                  <td className="px-4 py-3 font-medium">
                    <Link href={`/atletas/${a.athleteId}`} className="text-primary underline-offset-2 hover:underline">
                      {a.fullName}
                    </Link>
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {a.adherencePercent}% ({a.completedWeekCount}/{a.plannedWeekCount})
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {a.pendingFeedbacksCount > 0 ? (
                      <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-foreground">
                        {a.pendingFeedbacksCount} pendente(s)
                      </span>
                    ) : (
                      <span className="text-muted-foreground">0</span>
                    )}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-muted-foreground">
                    {formatPtBrDate(a.lastActivityAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
