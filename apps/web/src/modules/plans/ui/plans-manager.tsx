'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, X } from 'lucide-react';
import messages from '@/messages/pt-BR.json';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/state-panel';
import {
  createTrainingPlanAction,
  duplicateOrCopyPlanAction,
} from '@/modules/plans/actions';
import type { PlanRecord } from '@/modules/plans/repository';

type PlansTab = 'active' | 'templates';

function formatIsoDatePtBr(iso: string): string {
  const parts = iso.slice(0, 10).split('-');
  if (parts.length !== 3) return iso;
  const [y, m, d] = parts;
  return `${d}/${m}/${y}`;
}

function translatePlanStatus(status: PlanRecord['status']): string {
  if (status === 'published') return 'Publicada';
  if (status === 'archived') return 'Arquivada';
  return 'Rascunho';
}

export function PlansManager({
  plans,
  athletes,
}: {
  plans: PlanRecord[];
  athletes: { athleteId: string; fullName: string }[];
}) {
  const router = useRouter();
  const [tab, setTab] = React.useState<PlansTab>('active');
  const [modalOpen, setModalOpen] = React.useState(false);

  const [name, setName] = React.useState('');
  const [startsOn, setStartsOn] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [endsOn, setEndsOn] = React.useState(() =>
    new Date(Date.now() + 28 * 86_400_000).toISOString().slice(0, 10),
  );
  const [isTemplate, setIsTemplate] = React.useState(false);
  const [athleteId, setAthleteId] = React.useState<string>(athletes[0]?.athleteId ?? '');
  const [copyTargetId, setCopyTargetId] = React.useState<string>(athletes[0]?.athleteId ?? '');
  const [loading, setLoading] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ type: 'ok' | 'error'; text: string } | null>(
    null,
  );

  const activePlans = React.useMemo(() => plans.filter((p) => !p.isTemplate), [plans]);
  const templatePlans = React.useMemo(() => plans.filter((p) => p.isTemplate), [plans]);
  const visiblePlans = tab === 'active' ? activePlans : templatePlans;

  const athleteNameMap = React.useMemo(
    () => new Map(athletes.map((a) => [a.athleteId, a.fullName])),
    [athletes],
  );

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setFeedback(null);
    const res = await createTrainingPlanAction({
      name,
      startsOn,
      endsOn,
      isTemplate,
      athleteId: isTemplate ? null : athleteId || null,
    });
    setLoading(false);
    if (!res.ok) {
      setFeedback({ type: 'error', text: res.message });
      return;
    }
    setName('');
    setModalOpen(false);
    setTab(isTemplate ? 'templates' : 'active');
    setFeedback({ type: 'ok', text: 'Planilha criada com semanas geradas automaticamente.' });
    router.refresh();
  }

  async function handleCopy(source: PlanRecord, asTemplate: boolean) {
    setLoading(true);
    setFeedback(null);
    const res = await duplicateOrCopyPlanAction({
      sourcePlanId: source.id,
      targetAthleteId: asTemplate ? null : copyTargetId || null,
      newName: `${source.name} (cópia)`,
      newStartsOn: startsOn,
      asTemplate,
    });
    setLoading(false);
    if (!res.ok) {
      setFeedback({ type: 'error', text: res.message });
      return;
    }
    setFeedback({
      type: 'ok',
      text: `Cópia criada como rascunho (${res.data?.copiedWorkouts ?? 0} treino(s)).`,
    });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {messages.pages.coachPlans.title}
          </h1>
          <p className="text-sm text-muted-foreground">
            {activePlans.length} planilha(s) ativa(s) • {templatePlans.length} modelo(s)
          </p>
        </div>
        <Button
          type="button"
          onClick={() => {
            setIsTemplate(tab === 'templates');
            setFeedback(null);
            setModalOpen(true);
          }}
          className="gap-1.5"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Nova planilha</span>
        </Button>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-2">
        <div role="tablist" aria-label="Tipo de planilha" className="flex gap-1">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'active'}
            onClick={() => setTab('active')}
            className={`rounded-[var(--radius-md)] px-3.5 py-2 text-sm font-medium transition-colors ${
              tab === 'active'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-surface-muted hover:text-foreground'
            }`}
          >
            Planilhas ativas ({activePlans.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'templates'}
            onClick={() => setTab('templates')}
            className={`rounded-[var(--radius-md)] px-3.5 py-2 text-sm font-medium transition-colors ${
              tab === 'templates'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-surface-muted hover:text-foreground'
            }`}
          >
            Modelos ({templatePlans.length})
          </button>
        </div>

        {athletes.length > 0 && visiblePlans.length > 0 ? (
          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="copy-target" className="font-medium text-muted-foreground">
              Copiar para:
            </label>
            <select
              id="copy-target"
              value={copyTargetId}
              onChange={(e) => setCopyTargetId(e.target.value)}
              className="h-8 rounded-[var(--radius-md)] border border-border bg-surface px-2 text-xs"
            >
              {athletes.map((a) => (
                <option key={a.athleteId} value={a.athleteId}>
                  {a.fullName}
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>

      {feedback && !modalOpen ? (
        <p
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`text-sm ${feedback.type === 'error' ? 'text-destructive' : 'text-primary'}`}
        >
          {feedback.text}
        </p>
      ) : null}

      {visiblePlans.length === 0 ? (
        <EmptyState
          title={tab === 'active' ? 'Nenhuma planilha ativa' : 'Nenhum modelo salvo'}
          description={
            tab === 'active'
              ? 'Clique em "+ Nova planilha" no topo direito para montar um ciclo de treinos.'
              : 'Crie modelos reutilizáveis para acelerar a prescrição da sua equipe.'
          }
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {visiblePlans.map((p) => {
            const assignedAthlete = p.athleteId ? athleteNameMap.get(p.athleteId) : null;
            return (
              <li
                key={p.id}
                className="flex flex-col justify-between gap-4 rounded-[var(--radius-lg)] border border-border bg-surface p-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/planilhas/${p.id}`}
                      prefetch={true}
                      className="font-display text-base font-semibold text-foreground hover:text-primary hover:underline"
                    >
                      {p.name}
                    </Link>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        p.status === 'published'
                          ? 'bg-accent text-accent-foreground'
                          : 'border border-border bg-surface-muted text-muted-foreground'
                      }`}
                    >
                      {p.isTemplate ? 'Modelo' : translatePlanStatus(p.status)}
                    </span>
                  </div>
                  <p className="tabular-nums text-xs text-muted-foreground">
                    {formatIsoDatePtBr(p.startsOn)} até {formatIsoDatePtBr(p.endsOn)}
                    {assignedAthlete ? ` • ${assignedAthlete}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                  <Link
                    href={`/planilhas/${p.id}`}
                    prefetch={true}
                    className="inline-flex h-8 items-center rounded-[var(--radius-md)] bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                  >
                    Abrir
                  </Link>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={loading || !copyTargetId}
                    onClick={() => handleCopy(p, false)}
                  >
                    Copiar para atleta
                  </Button>
                  {!p.isTemplate ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={loading}
                      onClick={() => handleCopy(p, true)}
                    >
                      Salvar modelo
                    </Button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {modalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-plan-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div className="w-full max-w-lg rounded-[var(--radius-lg)] border border-border bg-surface p-6 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <h2 id="new-plan-modal-title" className="text-lg font-bold">
                Nova planilha
              </h2>
              <button
                type="button"
                aria-label="Fechar modal"
                onClick={() => setModalOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-muted-foreground hover:bg-surface-muted hover:text-foreground"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              <div>
                <label htmlFor="plan-name" className="block text-xs font-medium">
                  Nome do plano
                </label>
                <input
                  id="plan-name"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex.: Base 10K — 4 semanas"
                  className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="plan-start" className="block text-xs font-medium">
                    Início
                  </label>
                  <input
                    id="plan-start"
                    type="date"
                    required
                    value={startsOn}
                    onChange={(e) => setStartsOn(e.target.value)}
                    className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="plan-end" className="block text-xs font-medium">
                    Término
                  </label>
                  <input
                    id="plan-end"
                    type="date"
                    required
                    value={endsOn}
                    onChange={(e) => setEndsOn(e.target.value)}
                    className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={isTemplate}
                  onChange={(e) => setIsTemplate(e.target.checked)}
                  className="h-4 w-4"
                />
                <span>Salvar como modelo reutilizável</span>
              </label>

              {!isTemplate ? (
                <div>
                  <label htmlFor="plan-athlete" className="block text-xs font-medium">
                    Atleta
                  </label>
                  <select
                    id="plan-athlete"
                    value={athleteId}
                    onChange={(e) => setAthleteId(e.target.value)}
                    className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
                  >
                    <option value="">Selecione um atleta</option>
                    {athletes.map((a) => (
                      <option key={a.athleteId} value={a.athleteId}>
                        {a.fullName}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              {feedback ? (
                <p
                  role={feedback.type === 'error' ? 'alert' : 'status'}
                  className={`text-sm ${feedback.type === 'error' ? 'text-destructive' : 'text-primary'}`}
                >
                  {feedback.text}
                </p>
              ) : null}

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={loading}>
                  {loading ? 'Salvando...' : 'Criar planilha'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
