'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, Copy, Plus, SlidersHorizontal, X } from 'lucide-react';
import messages from '@/messages/pt-BR.json';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/state-panel';
import { createInvitationAction } from '@/modules/organizations/actions';
import type { DashboardAthleteRow, PendingJoinRequest } from '@/modules/coach/service';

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
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(dt);
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AT';
  if (parts.length === 1) return (parts[0] ?? 'AT').slice(0, 2).toUpperCase();
  return `${parts[0]?.[0] ?? ''}${parts[parts.length - 1]?.[0] ?? ''}`.toUpperCase();
}

export function AthletesDashboard({
  orgId,
  athletes,
  pendingRequests = [],
}: {
  orgId: string | null;
  athletes: DashboardAthleteRow[];
  pendingRequests?: PendingJoinRequest[];
}) {
  const router = useRouter();
  const [requests, setRequests] = React.useState<PendingJoinRequest[]>(pendingRequests);
  const [reviewingId, setReviewingId] = React.useState<string | null>(null);
  const [query, setQuery] = React.useState('');
  const [filter, setFilter] = React.useState<FilterMode>('all');
  const [inactiveDays, setInactiveDays] = React.useState(7);
  const [showDaysPopover, setShowDaysPopover] = React.useState(false);
  const [mountNowMs] = React.useState(() => Date.now());

  const [inviteOpen, setInviteOpen] = React.useState(false);
  const [inviteEmail, setInviteEmail] = React.useState('');
  const [inviteUrl, setInviteUrl] = React.useState<string | null>(null);
  const [inviteError, setInviteError] = React.useState<string | null>(null);
  const [inviting, setInviting] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  const overallAdherence = React.useMemo(() => {
    if (athletes.length === 0) return 0;
    const sum = athletes.reduce((acc, a) => acc + a.adherencePercent, 0);
    return Math.round(sum / athletes.length);
  }, [athletes]);

  const totalPendingFeedbacks = React.useMemo(
    () => athletes.reduce((acc, a) => acc + a.pendingFeedbacksCount, 0),
    [athletes],
  );

  const inactiveCount = React.useMemo(
    () => athletes.filter((a) => daysSinceIso(a.lastActivityAt, mountNowMs) >= inactiveDays).length,
    [athletes, inactiveDays, mountNowMs],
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

  async function handleReviewRequest(athleteId: string, decision: 'approve' | 'decline') {
    if (!orgId) return;
    setReviewingId(athleteId);
    try {
      const res = await fetch('/api/orgs/review-join', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ orgId, athleteId, decision }),
      });
      if (res.ok) {
        setRequests((prev) => prev.filter((r) => r.userId !== athleteId));
        router.refresh();
      }
    } finally {
      setReviewingId(null);
    }
  }

  async function handleInvite(event: React.FormEvent) {
    event.preventDefault();
    if (!orgId) return;
    setInviting(true);
    setInviteError(null);
    setInviteUrl(null);
    setCopied(false);
    const res = await createInvitationAction({ orgId, email: inviteEmail, role: 'athlete' });
    setInviting(false);
    if (!res.ok) {
      setInviteError(res.message);
      return;
    }
    const rawUrl = res.data?.inviteUrl ?? null;
    if (rawUrl) {
      try {
        const parsed = new URL(rawUrl);
        setInviteUrl(`${window.location.origin}${parsed.pathname}`);
      } catch {
        setInviteUrl(rawUrl);
      }
    } else {
      setInviteUrl(null);
    }
    setInviteEmail('');
  }

  async function handleCopyLink() {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const whatsappHref = inviteUrl
    ? `https://wa.me/?text=${encodeURIComponent(`Olá! Segue seu link de convite para acessar suas planilhas no KLOOP: ${inviteUrl}`)}`
    : null;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {messages.pages.coachAthletes.title}
          </h1>
          <p className="text-sm text-muted-foreground">
            {athletes.length} atleta(s) vinculado(s) à assessoria
          </p>
        </div>
        {orgId ? (
          <Button
            type="button"
            onClick={() => {
              setInviteOpen(true);
              setInviteError(null);
              setInviteUrl(null);
              setCopied(false);
            }}
            className="gap-1.5"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Convidar atleta</span>
          </Button>
        ) : null}
      </header>

      {requests.length > 0 ? (
        <section className="space-y-3 rounded-[var(--radius-lg)] border border-primary/40 bg-surface p-4">
          <h2 className="text-sm font-semibold">
            Solicitações pendentes ({requests.length})
          </h2>
          <ul className="divide-y divide-border">
            {requests.map((req) => (
              <li
                key={req.userId}
                className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
              >
                <span className="font-medium text-foreground">{req.fullName}</span>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={reviewingId === req.userId}
                    onClick={() => handleReviewRequest(req.userId, 'approve')}
                  >
                    Aprovar
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={reviewingId === req.userId}
                    onClick={() => handleReviewRequest(req.userId, 'decline')}
                  >
                    Recusar
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-[var(--radius-lg)] border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground">Adesão geral da equipe</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums">{overallAdherence}%</p>
        </div>
        <div className="rounded-[var(--radius-lg)] border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground">Feedbacks pendentes</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums">
            {totalPendingFeedbacks}
          </p>
        </div>
        <div className="relative rounded-[var(--radius-lg)] border border-border bg-surface p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              Sem atividade (≥ {inactiveDays} dias)
            </p>
            <button
              type="button"
              onClick={() => setShowDaysPopover((prev) => !prev)}
              aria-label="Configurar dias de alerta de inatividade"
              aria-expanded={showDaysPopover}
              className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-muted-foreground hover:bg-surface-muted hover:text-foreground"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums">{inactiveCount}</p>

          {showDaysPopover ? (
            <div className="absolute top-12 right-4 z-20 w-52 rounded-[var(--radius-md)] border border-border bg-surface p-3 shadow-md">
              <label htmlFor="inactive-days-n" className="block text-xs font-medium">
                Alerta sem atividade (dias)
              </label>
              <div className="mt-2 flex items-center gap-2">
                <input
                  id="inactive-days-n"
                  type="number"
                  min={1}
                  max={90}
                  value={inactiveDays}
                  onChange={(e) => setInactiveDays(Math.max(1, Number(e.target.value)))}
                  className="h-8 w-20 rounded-[var(--radius-sm)] border border-border bg-background px-2 text-sm tabular-nums"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setShowDaysPopover(false)}
                >
                  Ok
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex-1">
          <label htmlFor="athlete-search" className="sr-only">
            Buscar atleta
          </label>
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
              ['inactive_days', `Inativos ≥ ${inactiveDays}d`],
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
                <th className="px-4 py-3">Plano atual</th>
                <th className="px-4 py-3">Adesão semanal</th>
                <th className="px-4 py-3">Feedbacks</th>
                <th className="px-4 py-3">Última atividade</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((a) => (
                <tr key={a.athleteId} className="hover:bg-surface-muted/40">
                  <td className="px-4 py-3">
                    <Link
                      href={`/atletas/${a.athleteId}`}
                      prefetch={true}
                      className="flex items-center gap-2.5 font-medium text-foreground hover:text-primary"
                    >
                      <span
                        aria-hidden="true"
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-muted text-xs font-bold text-foreground"
                      >
                        {getInitials(a.fullName)}
                      </span>
                      <span className="underline-offset-2 hover:underline">{a.fullName}</span>
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {a.currentPlanName ?? 'Sem planilha ativa'}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-surface-muted">
                        <div
                          className="h-full rounded-full bg-primary transition-all"
                          style={{ width: `${Math.min(100, Math.max(0, a.adherencePercent))}%` }}
                        />
                      </div>
                      <span className="tabular-nums text-xs font-medium">
                        {a.adherencePercent}% ({a.completedWeekCount}/{a.plannedWeekCount})
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {a.pendingFeedbacksCount > 0 ? (
                      <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-foreground">
                        {a.pendingFeedbacksCount} pendente(s)
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">Em dia</span>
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

      {inviteOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="invite-athlete-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInviteOpen(false);
          }}
        >
          <div className="w-full max-w-md rounded-[var(--radius-lg)] border border-border bg-surface p-6 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <h2 id="invite-athlete-modal-title" className="text-lg font-bold">
                {messages.org.inviteAthleteTitle}
              </h2>
              <button
                type="button"
                aria-label="Fechar modal"
                onClick={() => setInviteOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-muted-foreground hover:bg-surface-muted hover:text-foreground"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Gere um link exclusivo (expira em 7 dias) e envie diretamente para o atleta.
            </p>

            <form onSubmit={handleInvite} className="mt-4 space-y-3">
              <div>
                <label htmlFor="modal-invite-email" className="block text-xs font-medium">
                  {messages.org.inviteEmailLabel}
                </label>
                <input
                  id="modal-invite-email"
                  type="email"
                  required
                  placeholder="atleta@exemplo.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
                />
              </div>

              {inviteError ? (
                <p role="alert" className="text-xs text-destructive">
                  {inviteError}
                </p>
              ) : null}

              <Button type="submit" disabled={inviting} className="w-full">
                {inviting ? messages.auth.submitting : messages.org.inviteButton}
              </Button>
            </form>

            {inviteUrl ? (
              <div className="mt-4 space-y-3 rounded-[var(--radius-md)] border border-border bg-background p-3">
                <p className="text-xs font-medium text-muted-foreground">
                  {messages.org.inviteReady}
                </p>
                <p className="break-all font-mono text-xs">{inviteUrl}</p>
                <p className="text-[11px] text-muted-foreground">
                  Dica: abra este link em uma aba anônima para criar e testar a conta do atleta sem
                  sair da sua conta atual.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleCopyLink}
                    className="gap-1.5"
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{copied ? 'Link copiado!' : 'Copiar link'}</span>
                  </Button>
                  {whatsappHref ? (
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-8 items-center justify-center rounded-[var(--radius-md)] bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                    >
                      Enviar no WhatsApp
                    </a>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
