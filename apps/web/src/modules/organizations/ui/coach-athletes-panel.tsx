'use client';

import * as React from 'react';
import messages from '@/messages/pt-BR.json';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/state-panel';
import { createInvitationAction } from '@/modules/organizations/actions';
import type { CoachAthleteListItem } from '@/modules/organizations/service';

export function CoachAthletesPanel({
  orgId,
  athletes,
}: {
  orgId: string | null;
  athletes: CoachAthleteListItem[];
}) {
  const [email, setEmail] = React.useState('');
  const [inviteUrl, setInviteUrl] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleInvite(event: React.FormEvent) {
    event.preventDefault();
    if (!orgId) return;
    setLoading(true);
    setError(null);
    setInviteUrl(null);
    const result = await createInvitationAction({ orgId, email, role: 'athlete' });
    setLoading(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setInviteUrl(result.data?.inviteUrl ?? null);
    setEmail('');
  }

  return (
    <div className="space-y-6">
      {orgId ? (
        <section className="rounded-[var(--radius-lg)] border border-border bg-surface p-5">
          <h2 className="text-base font-semibold">{messages.org.inviteAthleteTitle}</h2>
          <form onSubmit={handleInvite} className="mt-3 flex flex-col gap-3 sm:flex-row">
            <div className="flex-1">
              <label htmlFor="athlete-invite-email" className="sr-only">
                {messages.org.inviteEmailLabel}
              </label>
              <input
                id="athlete-invite-email"
                type="email"
                required
                placeholder={messages.org.inviteEmailLabel}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
              />
            </div>
            <Button type="submit" disabled={loading}>
              {loading ? messages.auth.submitting : messages.org.inviteButton}
            </Button>
          </form>

          {error ? (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {error}
            </p>
          ) : null}

          {inviteUrl ? (
            <div className="mt-3 rounded-[var(--radius-md)] border border-border bg-background p-3">
              <p className="text-xs font-medium text-muted-foreground">
                {messages.org.inviteReady}
              </p>
              <p className="mt-1 break-all font-mono text-xs">{inviteUrl}</p>
            </div>
          ) : null}
        </section>
      ) : null}

      <section aria-label={messages.org.athletesListTitle}>
        {athletes.length === 0 ? (
          <EmptyState
            title={messages.pages.coachAthletes.emptyTitle}
            description={messages.pages.coachAthletes.emptyDescription}
          />
        ) : (
          <ul className="divide-y divide-border rounded-[var(--radius-lg)] border border-border bg-surface">
            {athletes.map((athlete) => (
              <li
                key={athlete.athleteId}
                className="flex items-center justify-between px-4 py-3 text-sm"
              >
                <span className="font-medium text-foreground">{athlete.fullName}</span>
                <span className="tabular-nums text-xs text-muted-foreground">
                  {messages.org.startedAtLabel} {athlete.startedAt}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
