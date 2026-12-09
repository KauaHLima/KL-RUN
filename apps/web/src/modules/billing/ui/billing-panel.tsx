'use client';

import * as React from 'react';
import {
  BILLING_PLANS,
  formatCentsPtBr,
  getPlanPriceCents,
  type BillingCycle,
  type BillingPlanId,
} from '@/domain/billing/subscription';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/state-panel';
import type { OrgBillingOverview } from '@/modules/billing/service';

function translateBillingStatus(status: OrgBillingOverview['billingStatus']): string {
  switch (status) {
    case 'trial':
      return 'Período de teste';
    case 'active':
      return 'Ativa';
    case 'past_due':
      return 'Pagamento em atraso';
    case 'read_only':
      return 'Somente leitura';
    default:
      return status;
  }
}

function translateInvoiceStatus(status: string): string {
  const normalized = status.toUpperCase();
  if (normalized === 'PENDING') return 'Pendente';
  if (normalized === 'RECEIVED' || normalized === 'CONFIRMED' || normalized === 'PAID') return 'Paga';
  if (normalized === 'OVERDUE') return 'Vencida';
  if (normalized === 'CANCELED' || normalized === 'REFUNDED') return 'Cancelada';
  return status;
}

function formatIsoDatePtBr(iso: string): string {
  const parts = iso.slice(0, 10).split('-');
  if (parts.length !== 3) return iso;
  const [y, m, d] = parts;
  return `${d}/${m}/${y}`;
}

export function BillingPanel({ overview }: { overview: OrgBillingOverview }) {
  const [plan, setPlan] = React.useState<BillingPlanId>(
    overview.plan === 'pro' ? 'pro' : 'starter',
  );
  const [cycle, setCycle] = React.useState<BillingCycle>('monthly');
  const [cpfCnpj, setCpfCnpj] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    type: 'ok' | 'error';
    text: string;
    url?: string | null;
  } | null>(null);

  const selectedPrice = getPlanPriceCents(plan, cycle);

  async function handleSubscribe(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/billing/subscribe', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          orgId: overview.orgId,
          plan,
          billingCycle: cycle,
          name: overview.orgName,
          ...(!overview.hasAsaasCustomer ? { cpfCnpj } : {}),
        }),
      });
      const data = (await res.json().catch(() => null)) as
        | { invoiceUrl?: string; error?: string }
        | null;
      setSaving(false);
      if (!res.ok || !data?.invoiceUrl) {
        setFeedback({
          type: 'error',
          text: data?.error ?? 'Não foi possível iniciar o checkout da assinatura.',
        });
        return;
      }
      window.location.href = data.invoiceUrl;
    } catch {
      setSaving(false);
      setFeedback({ type: 'error', text: 'Falha de conexão ao gerar assinatura.' });
    }
  }

  return (
    <div className="space-y-6">
      {overview.billingStatus === 'past_due' ? (
        <section role="alert" className="rounded-[var(--radius-lg)] border border-zone-3 bg-surface p-4 text-sm">
          <p className="font-semibold text-zone-3">Pagamento em atraso (período de carência)</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Regularize a fatura{overview.graceUntil ? ` até ${overview.graceUntil.slice(0, 10)}` : ''} para evitar o bloqueio de escrita do staff (`read_only`).
          </p>
        </section>
      ) : null}

      {overview.billingStatus === 'read_only' ? (
        <section role="alert" className="rounded-[var(--radius-lg)] border border-destructive bg-surface p-4 text-sm">
          <p className="font-semibold text-destructive">Assessoria em modo somente leitura (read_only)</p>
          <p className="mt-1 text-xs text-muted-foreground">
            A escrita do staff está temporariamente bloqueada até a regularização. Conforme a RN-07, todos os atletas mantêm 100% da leitura e exportação dos próprios dados.
          </p>
        </section>
      ) : null}

      <form
        onSubmit={handleSubscribe}
        className="space-y-4 rounded-[var(--radius-lg)] border border-border bg-surface p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Assinatura da assessoria</h2>
          <span className="rounded-full border border-border px-2.5 py-0.5 text-xs">
            Status: <strong>{translateBillingStatus(overview.billingStatus)}</strong>
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {BILLING_PLANS.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={plan === p.id}
              onClick={() => setPlan(p.id)}
              className={`rounded-[var(--radius-md)] border p-4 text-left ${
                plan === p.id ? 'border-primary bg-primary/5' : 'border-border bg-background'
              }`}
            >
              <p className="font-display text-sm font-bold">{p.label}</p>
              <p className="mt-1 tabular-nums text-lg font-bold">
                {formatCentsPtBr(cycle === 'yearly' ? p.yearlyPriceCents : p.monthlyPriceCents)}
                <span className="text-xs font-normal text-muted-foreground">
                  /{cycle === 'yearly' ? 'ano' : 'mês'}
                </span>
              </p>
              <p className="mt-1 text-xs text-muted-foreground">Até {p.maxAthletes} atletas</p>
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="bill-cycle" className="block text-xs font-medium">Ciclo</label>
            <select
              id="bill-cycle"
              value={cycle}
              onChange={(e) => setCycle(e.target.value as BillingCycle)}
              className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-2 text-sm"
            >
              <option value="monthly">Mensal</option>
              <option value="yearly">Anual</option>
            </select>
          </div>
          {!overview.hasAsaasCustomer ? (
            <div>
              <label htmlFor="bill-cpfcnpj" className="block text-xs font-medium">
                CPF ou CNPJ do titular
              </label>
              <input
                id="bill-cpfcnpj"
                type="text"
                inputMode="numeric"
                required
                placeholder="Somente números"
                value={cpfCnpj}
                onChange={(e) => setCpfCnpj(e.target.value)}
                className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm tabular-nums"
              />
            </div>
          ) : null}
        </div>

        {feedback ? (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`text-sm ${feedback.type === 'error' ? 'text-destructive' : 'text-primary'}`}
          >
            <p>{feedback.text}</p>
            {feedback.url ? (
              <a href={feedback.url} target="_blank" rel="noreferrer" className="underline">
                Abrir fatura no Asaas
              </a>
            ) : null}
          </div>
        ) : null}

        <Button type="submit" disabled={saving}>
          {saving ? 'Redirecionando...' : `Assinar / Gerenciar Plano (${formatCentsPtBr(selectedPrice)})`}
        </Button>
      </form>

      <section className="rounded-[var(--radius-lg)] border border-border bg-surface p-5">
        <h2 className="mb-3 text-base font-semibold">Histórico de faturas</h2>
        {overview.invoices.length === 0 ? (
          <EmptyState
            title="Nenhuma fatura emitida"
            description="As faturas da sua assinatura aparecerão aqui após a contratação."
          />
        ) : (
          <ul className="divide-y divide-border text-sm">
            {overview.invoices.map((inv) => (
              <li key={inv.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 tabular-nums">
                <span>
                  Vencimento {formatIsoDatePtBr(inv.dueDate)} • <strong>{formatCentsPtBr(inv.valueCents)}</strong>
                </span>
                <span className="flex items-center gap-3 text-xs">
                  <span className="rounded-full border border-border px-2 py-0.5">
                    {translateInvoiceStatus(inv.status)}
                  </span>
                  {inv.invoiceUrl ? (
                    <a href={inv.invoiceUrl} target="_blank" rel="noreferrer" className="text-primary underline">
                      Pagar
                    </a>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
