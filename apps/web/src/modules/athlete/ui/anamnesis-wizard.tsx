'use client';

import * as React from 'react';
import type { AnamnesisAnswers } from '@/domain/athlete/anamnesis';
import { Button } from '@/components/ui/button';
import { submitAnamnesisAction } from '@/modules/athlete/actions';

const STEPS = [
  { id: 0, title: '1. Objetivo principal' },
  { id: 1, title: '2. Histórico na corrida' },
  { id: 2, title: '3. Tempo de prática' },
  { id: 3, title: '4. Tempo disponível por treino' },
  { id: 4, title: '5. Saúde e hábitos' },
] as const;

export function AnamnesisWizard({
  initialVersion,
  initialAnswers,
}: {
  initialVersion: number;
  initialAnswers: AnamnesisAnswers | null;
}) {
  const [step, setStep] = React.useState(0);
  // Rascunho mantido apenas em memória (nunca salvo em IndexedDB/localStorage)
  const [draft, setDraft] = React.useState<AnamnesisAnswers>(
    initialAnswers ?? {
      goal: '',
      runningHistory: '',
      practiceTimeMonths: 6,
      availableMinutesPerSession: 45,
      healthAndHabits: '',
    },
  );
  const [saving, setSaving] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ type: 'ok' | 'error'; text: string } | null>(
    null,
  );

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFeedback(null);
    const res = await submitAnamnesisAction(draft);
    setSaving(false);
    if (!res.ok) {
      setFeedback({ type: 'error', text: res.message });
      return;
    }
    setFeedback({
      type: 'ok',
      text: `Anamnese salva como versão ${res.data?.version ?? initialVersion + 1}.`,
    });
  }

  return (
    <div className="space-y-5">
      <section className="rounded-[var(--radius-lg)] border border-primary/30 bg-surface p-4 text-xs text-muted-foreground">
        <p className="font-semibold text-foreground">Quem vê estes dados e por quê (LGPD)</p>
        <p className="mt-1">
          Apenas você e seu treinador vinculado (quando seu consentimento de dados de saúde estiver ativo) podem consultar sua anamnese para ajustar a intensidade dos treinos com segurança. Cada leitura fica registrada em auditoria e você pode revogar o acesso a qualquer momento nas configurações do perfil.
        </p>
      </section>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-[var(--radius-lg)] border border-border bg-surface p-5"
      >
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">
          {STEPS[step]?.title} • Versão atual: {initialVersion}
        </p>

        {step === 0 ? (
          <div>
            <label htmlFor="an-goal" className="block text-sm font-medium">
              Qual é seu principal objetivo na corrida?
            </label>
            <textarea
              id="an-goal"
              rows={3}
              required
              value={draft.goal}
              onChange={(e) => setDraft({ ...draft, goal: e.target.value })}
              className="mt-1.5 w-full rounded-[var(--radius-md)] border border-border bg-background p-3 text-sm"
            />
          </div>
        ) : null}

        {step === 1 ? (
          <div>
            <label htmlFor="an-hist" className="block text-sm font-medium">
              Conte brevemente seu histórico de treinos e provas
            </label>
            <textarea
              id="an-hist"
              rows={3}
              required
              value={draft.runningHistory}
              onChange={(e) => setDraft({ ...draft, runningHistory: e.target.value })}
              className="mt-1.5 w-full rounded-[var(--radius-md)] border border-border bg-background p-3 text-sm"
            />
          </div>
        ) : null}

        {step === 2 ? (
          <div>
            <label htmlFor="an-months" className="block text-sm font-medium">
              Há quantos meses você pratica corrida regularmente?
            </label>
            <input
              id="an-months"
              type="number"
              min={0}
              max={600}
              required
              value={draft.practiceTimeMonths}
              onChange={(e) =>
                setDraft({ ...draft, practiceTimeMonths: Number(e.target.value) })
              }
              className="mt-1.5 h-10 w-40 rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm tabular-nums"
            />
          </div>
        ) : null}

        {step === 3 ? (
          <div>
            <label htmlFor="an-mins" className="block text-sm font-medium">
              Quantos minutos você tem disponíveis por treino?
            </label>
            <input
              id="an-mins"
              type="number"
              min={15}
              max={300}
              required
              value={draft.availableMinutesPerSession}
              onChange={(e) =>
                setDraft({ ...draft, availableMinutesPerSession: Number(e.target.value) })
              }
              className="mt-1.5 h-10 w-40 rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm tabular-nums"
            />
          </div>
        ) : null}

        {step === 4 ? (
          <div>
            <label htmlFor="an-health" className="block text-sm font-medium">
              Lesões recentes, restrições médicas, sono e hábitos
            </label>
            <textarea
              id="an-health"
              rows={4}
              required
              value={draft.healthAndHabits}
              onChange={(e) => setDraft({ ...draft, healthAndHabits: e.target.value })}
              className="mt-1.5 w-full rounded-[var(--radius-md)] border border-border bg-background p-3 text-sm"
            />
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

        <div className="flex items-center justify-between pt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
          >
            Anterior
          </Button>
          {step < STEPS.length - 1 ? (
            <Button type="button" size="sm" onClick={() => setStep((s) => s + 1)}>
              Próxima etapa
            </Button>
          ) : (
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? 'Salvando...' : 'Salvar nova versão'}
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
