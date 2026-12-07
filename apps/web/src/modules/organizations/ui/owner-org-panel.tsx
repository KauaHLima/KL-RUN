'use client';

import * as React from 'react';
import messages from '@/messages/pt-BR.json';
import { Button } from '@/components/ui/button';
import {
  createInvitationAction,
  createOrganizationAction,
} from '@/modules/organizations/actions';

export function OwnerOrgPanel({ initialOrgId }: { initialOrgId: string | null }) {
  const [orgId, setOrgId] = React.useState<string | null>(initialOrgId);
  const [name, setName] = React.useState('');
  const [slug, setSlug] = React.useState('');
  const [coachEmail, setCoachEmail] = React.useState('');
  const [inviteUrl, setInviteUrl] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleCreateOrg(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    const result = await createOrganizationAction({ name, slug });
    setLoading(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setOrgId(result.data?.orgId ?? null);
  }

  async function handleInviteCoach(event: React.FormEvent) {
    event.preventDefault();
    if (!orgId) return;
    setLoading(true);
    setError(null);
    setInviteUrl(null);
    const result = await createInvitationAction({
      orgId,
      email: coachEmail,
      role: 'coach',
    });
    setLoading(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setInviteUrl(result.data?.inviteUrl ?? null);
    setCoachEmail('');
  }

  return (
    <div className="space-y-6">
      {!orgId ? (
        <section className="rounded-[var(--radius-lg)] border border-border bg-surface p-6">
          <h2 className="text-base font-semibold">{messages.org.createTitle}</h2>
          <form onSubmit={handleCreateOrg} className="mt-4 space-y-4">
            <div>
              <label htmlFor="org-name" className="block text-sm font-medium">
                {messages.org.nameLabel}
              </label>
              <input
                id="org-name"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="org-slug" className="block text-sm font-medium">
                {messages.org.slugLabel}
              </label>
              <input
                id="org-slug"
                type="text"
                required
                pattern="[a-z0-9-]+"
                value={slug}
                onChange={(e) => setSlug(e.target.value.toLowerCase())}
                className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
              />
            </div>
            <Button type="submit" disabled={loading}>
              {loading ? messages.auth.submitting : messages.org.createButton}
            </Button>
          </form>
        </section>
      ) : (
        <section className="rounded-[var(--radius-lg)] border border-border bg-surface p-6">
          <h2 className="text-base font-semibold">{messages.org.inviteCoachTitle}</h2>
          <form onSubmit={handleInviteCoach} className="mt-4 flex flex-col gap-3 sm:flex-row">
            <div className="flex-1">
              <label htmlFor="coach-email" className="sr-only">
                {messages.org.inviteEmailLabel}
              </label>
              <input
                id="coach-email"
                type="email"
                required
                placeholder={messages.org.inviteEmailLabel}
                value={coachEmail}
                onChange={(e) => setCoachEmail(e.target.value)}
                className="h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
              />
            </div>
            <Button type="submit" disabled={loading}>
              {loading ? messages.auth.submitting : messages.org.inviteButton}
            </Button>
          </form>

          {inviteUrl ? (
            <div className="mt-4 rounded-[var(--radius-md)] border border-border bg-background p-3">
              <p className="text-xs font-medium text-muted-foreground">
                {messages.org.inviteReady}
              </p>
              <p className="mt-1 break-all font-mono text-xs">{inviteUrl}</p>
            </div>
          ) : null}
        </section>
      )}

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
