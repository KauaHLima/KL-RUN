'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/state-panel';
import {
  superAdminCreateOrgAction,
  superAdminUpdateBillingAction,
} from '@/modules/super-admin/actions';
import type {
  BillingStatus,
  SuperAdminOrgSummary,
} from '@/modules/super-admin/service';

export function SuperAdminPanel({
  totalActiveAthletes,
  totalCompletedWorkouts,
  organizations,
}: {
  totalActiveAthletes: number;
  totalCompletedWorkouts: number;
  organizations: SuperAdminOrgSummary[];
}) {
  const [name, setName] = React.useState('');
  const [slug, setSlug] = React.useState('');
  const [plan, setPlan] = React.useState<'trial' | 'starter' | 'pro'>('trial');
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState<{ type: 'ok' | 'error'; text: string } | null>(
    null,
  );

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    const res = await superAdminCreateOrgAction({ name, slug, plan });
    setBusy(false);
    if (!res.ok) {
      setMessage({ type: 'error', text: res.message });
      return;
    }
    setName('');
    setSlug('');
    setMessage({ type: 'ok', text: 'Assessoria criada com status trial.' });
  }

  async function handleStatusChange(orgId: string, billingStatus: BillingStatus) {
    setBusy(true);
    setMessage(null);
    const res = await superAdminUpdateBillingAction({ orgId, billingStatus });
    setBusy(false);
    setMessage(
      res.ok
        ? { type: 'ok', text: `billing_status atualizado para ${billingStatus}.` }
        : { type: 'error', text: res.message },
    );
  }

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-[var(--radius-lg)] border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground">Assessorias</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums">
            {organizations.length}
          </p>
        </div>
        <div className="rounded-[var(--radius-lg)] border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground">Atletas ativos</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums">
            {totalActiveAthletes}
          </p>
        </div>
        <div className="col-span-2 rounded-[var(--radius-lg)] border border-border bg-surface p-4 sm:col-span-1">
          <p className="text-xs text-muted-foreground">Treinos concluídos</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums">
            {totalCompletedWorkouts}
          </p>
        </div>
      </section>

      <form
        onSubmit={handleCreate}
        className="space-y-3 rounded-[var(--radius-lg)] border border-border bg-surface p-5"
      >
        <h2 className="text-base font-semibold">Criar assessoria (Super Admin)</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <input
            aria-label="Nome da assessoria"
            required
            placeholder="Nome"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-10 rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
          />
          <input
            aria-label="Slug da assessoria"
            required
            pattern="[a-z0-9-]+"
            placeholder="slug-da-assessoria"
            value={slug}
            onChange={(e) => setSlug(e.target.value.toLowerCase())}
            className="h-10 rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
          />
          <select
            aria-label="Plano"
            value={plan}
            onChange={(e) => setPlan(e.target.value as 'trial' | 'starter' | 'pro')}
            className="h-10 rounded-[var(--radius-md)] border border-border bg-background px-2 text-sm"
          >
            <option value="trial">Trial</option>
            <option value="starter">Starter</option>
            <option value="pro">Pro</option>
          </select>
        </div>
        <Button type="submit" size="sm" disabled={busy}>
          Criar assessoria
        </Button>
      </form>

      {message ? (
        <p
          role={message.type === 'error' ? 'alert' : 'status'}
          className={`text-sm font-medium ${
            message.type === 'error' ? 'text-destructive' : 'text-primary'
          }`}
        >
          {message.text}
        </p>
      ) : null}

      {organizations.length === 0 ? (
        <EmptyState
          title="Nenhuma assessoria cadastrada"
          description="Crie a primeira assessoria piloto do beta acima."
        />
      ) : (
        <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-border bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-surface-muted/60 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Assessoria</th>
                <th className="px-4 py-3">Atletas ativos</th>
                <th className="px-4 py-3">Treinos concluídos</th>
                <th className="px-4 py-3">billing_status (manual)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {organizations.map((org) => (
                <tr key={org.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{org.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {org.slug} • {org.plan}
                    </p>
                  </td>
                  <td className="px-4 py-3 tabular-nums">{org.activeAthletes}</td>
                  <td className="px-4 py-3 tabular-nums">{org.completedWorkouts}</td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`Status de cobrança de ${org.name}`}
                      defaultValue={org.billingStatus}
                      disabled={busy}
                      onChange={(e) =>
                        handleStatusChange(org.id, e.target.value as BillingStatus)
                      }
                      className="h-9 rounded-[var(--radius-md)] border border-border bg-background px-2 text-xs"
                    >
                      <option value="trial">trial</option>
                      <option value="active">active</option>
                      <option value="past_due">past_due</option>
                      <option value="read_only">read_only</option>
                    </select>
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
