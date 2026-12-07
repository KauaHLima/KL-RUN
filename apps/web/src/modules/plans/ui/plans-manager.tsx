'use client';

import * as React from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/state-panel';
import {
  createTrainingPlanAction,
  duplicateOrCopyPlanAction,
} from '@/modules/plans/actions';
import type { PlanRecord } from '@/modules/plans/repository';

export function PlansManager({
  plans,
  athletes,
}: {
  plans: PlanRecord[];
  athletes: { athleteId: string; fullName: string }[];
}) {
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
    setFeedback({ type: 'ok', text: 'Planilha criada com semanas geradas automaticamente.' });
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
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleCreate}
        className="space-y-4 rounded-[var(--radius-lg)] border border-border bg-surface p-5"
      >
        <h2 className="text-base font-semibold">Nova planilha ou modelo reutilizável</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="plan-name" className="block text-xs font-medium">Nome do plano</label>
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
          <div className="flex items-end pb-2">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={isTemplate}
                onChange={(e) => setIsTemplate(e.target.checked)}
                className="h-4 w-4"
              />
              <span>Salvar como modelo reutilizável</span>
            </label>
          </div>
          <div>
            <label htmlFor="plan-start" className="block text-xs font-medium">Início</label>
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
            <label htmlFor="plan-end" className="block text-xs font-medium">Término</label>
            <input
              id="plan-end"
              type="date"
              required
              value={endsOn}
              onChange={(e) => setEndsOn(e.target.value)}
              className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
            />
          </div>
          {!isTemplate ? (
            <div className="sm:col-span-2">
              <label htmlFor="plan-athlete" className="block text-xs font-medium">Atleta</label>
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
        </div>

        {feedback ? (
          <p
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`text-sm ${feedback.type === 'error' ? 'text-destructive' : 'text-primary'}`}
          >
            {feedback.text}
          </p>
        ) : null}

        <Button type="submit" disabled={loading}>
          {loading ? 'Salvando...' : 'Criar planilha'}
        </Button>
      </form>

      {athletes.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label htmlFor="copy-target" className="font-medium text-muted-foreground">
            Destino ao copiar modelo/plano:
          </label>
          <select
            id="copy-target"
            value={copyTargetId}
            onChange={(e) => setCopyTargetId(e.target.value)}
            className="h-9 rounded-[var(--radius-md)] border border-border bg-surface px-2 text-xs"
          >
            {athletes.map((a) => (
              <option key={a.athleteId} value={a.athleteId}>
                {a.fullName}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {plans.length === 0 ? (
        <EmptyState
          title="Nenhuma planilha criada"
          description="Crie uma planilha individual ou modelo reutilizável acima."
        />
      ) : (
        <ul className="divide-y divide-border rounded-[var(--radius-lg)] border border-border bg-surface">
          {plans.map((p) => (
            <li key={p.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <Link href={`/planilhas/${p.id}`} className="font-semibold text-primary hover:underline">
                  {p.name}
                </Link>
                <p className="mt-0.5 tabular-nums text-xs text-muted-foreground">
                  {p.startsOn} até {p.endsOn} • {p.isTemplate ? 'Modelo' : p.status}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={loading || !copyTargetId}
                  onClick={() => handleCopy(p, false)}
                >
                  Copiar para atleta
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={loading}
                  onClick={() => handleCopy(p, true)}
                >
                  Duplicar como modelo
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
