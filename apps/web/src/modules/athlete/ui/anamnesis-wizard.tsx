'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import type { AnamnesisAnswers } from '@/domain/athlete/anamnesis';
import { Button } from '@/components/ui/button';
import { submitAnamnesisAction } from '@/modules/athlete/actions';

const STEPS = [
  { id: 0, title: '1. Objetivo e dias disponíveis' },
  { id: 1, title: '2. Tempo de prática na corrida' },
  { id: 2, title: '3. Tempo disponível por treino' },
  { id: 3, title: '4. Sono, rotina e observações' },
] as const;

const WEEKDAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'] as const;
const SLEEP_HOURS = ['< 5h', '5h–6h', '6h–7h', '7h–8h', '8h+'] as const;
const SLEEP_QUALITY = ['Ruim', 'Regular', 'Boa', 'Ótima'] as const;
const WORK_ROUTINES = [
  'Sentado / escritório',
  'Em pé / ativo',
  'Trabalho físico pesado',
  'Turnos / variável',
  'Estudante',
] as const;
const SESSION_PRESETS = [
  { label: '30 min', minutes: 30 },
  { label: '45 min', minutes: 45 },
  { label: '1h', minutes: 60 },
  { label: '1h30', minutes: 90 },
  { label: '2h+', minutes: 120 },
] as const;

function chipClass(selected: boolean): string {
  return `rounded-[var(--radius-md)] border px-3 py-1.5 text-xs font-semibold transition-colors ${
    selected
      ? 'border-primary bg-primary text-primary-foreground'
      : 'border-border bg-background text-muted-foreground hover:bg-surface-muted hover:text-foreground'
  }`;
}

export function AnamnesisWizard({
  initialVersion,
  initialAnswers,
}: {
  initialVersion: number;
  initialAnswers: AnamnesisAnswers | null;
}) {
  const router = useRouter();
  const [step, setStep] = React.useState(0);

  const [goal, setGoal] = React.useState(initialAnswers?.goal ?? '');
  const [availableDays, setAvailableDays] = React.useState<string[]>(
    initialAnswers?.availableDays ?? ['Seg', 'Qua', 'Sex'],
  );

  const initMonths = initialAnswers?.practiceTimeMonths ?? 6;
  const initUnit = initialAnswers?.practiceTimeUnit ?? (initMonths >= 12 && initMonths % 12 === 0 ? 'years' : 'months');
  const [practiceUnit, setPracticeUnit] = React.useState<'months' | 'years'>(initUnit);
  const [practiceValue, setPracticeValue] = React.useState<string>(() =>
    String(
      initialAnswers?.practiceTimeValue ??
        (initUnit === 'years' ? Math.round(initMonths / 12) : initMonths),
    ),
  );
  const [runningHistory, setRunningHistory] = React.useState(initialAnswers?.runningHistory ?? '');

  const initSessionMin = initialAnswers?.availableMinutesPerSession ?? 60;
  const [sessionHours, setSessionHours] = React.useState<number>(Math.floor(initSessionMin / 60));
  const [sessionMins, setSessionMins] = React.useState<number>(initSessionMin % 60);

  const [sleepHours, setSleepHours] = React.useState(initialAnswers?.sleepHours ?? '7h–8h');
  const [sleepQuality, setSleepQuality] = React.useState(initialAnswers?.sleepQuality ?? 'Boa');
  const [workRoutine, setWorkRoutine] = React.useState(
    initialAnswers?.workRoutine ?? 'Sentado / escritório',
  );
  const [injuriesNotes, setInjuriesNotes] = React.useState(initialAnswers?.injuriesNotes ?? '');

  const [saving, setSaving] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ type: 'ok' | 'error'; text: string } | null>(
    null,
  );

  const totalSessionMinutes = Math.min(300, Math.max(15, sessionHours * 60 + sessionMins));

  function toggleDay(day: string) {
    setAvailableDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day],
    );
  }

  async function handleSave() {
    if (saving) return;

    const parsedPractice = Math.max(0, Math.floor(Number(practiceValue) || 0));
    const practiceTimeMonths = Math.min(
      600,
      practiceUnit === 'years' ? parsedPractice * 12 : parsedPractice,
    );

    const summaryParts = [
      `Sono: ${sleepHours} (${sleepQuality})`,
      `Rotina: ${workRoutine}`,
      availableDays.length > 0 ? `Dias: ${availableDays.join(', ')}` : null,
      injuriesNotes.trim() ? `Obs.: ${injuriesNotes.trim()}` : null,
    ].filter(Boolean);

    const payload: AnamnesisAnswers = {
      goal: goal.trim() || 'Evoluir na corrida com segurança',
      runningHistory:
        runningHistory.trim() ||
        `Pratica há ${parsedPractice} ${practiceUnit === 'years' ? 'ano(s)' : 'mês(es)'}.`,
      practiceTimeMonths,
      practiceTimeValue: parsedPractice,
      practiceTimeUnit: practiceUnit,
      availableMinutesPerSession: totalSessionMinutes,
      availableDays,
      sleepHours,
      sleepQuality,
      workRoutine,
      injuriesNotes: injuriesNotes.trim() || undefined,
      healthAndHabits: summaryParts.join(' · '),
    };

    setSaving(true);
    setFeedback(null);
    const res = await submitAnamnesisAction(payload);
    if (!res.ok) {
      setSaving(false);
      setFeedback({ type: 'error', text: res.message });
      return;
    }

    setFeedback({
      type: 'ok',
      text: 'Anamnese salva com sucesso! Redirecionando...',
    });
    router.replace('/hoje');
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <section className="rounded-[var(--radius-lg)] border border-primary/30 bg-surface p-4 text-xs text-muted-foreground">
        <p className="font-semibold text-foreground">Quem vê estes dados e por quê (LGPD)</p>
        <p className="mt-1">
          Apenas você e seu treinador vinculado (quando seu consentimento de dados de saúde estiver
          ativo) podem consultar sua anamnese para ajustar a intensidade dos treinos com segurança.
        </p>
      </section>

      <form
        onSubmit={(e) => e.preventDefault()}
        className="space-y-5 rounded-[var(--radius-lg)] border border-border bg-surface p-5"
      >
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">
          {STEPS[step]?.title}
          {initialVersion > 0 ? ` · v${initialVersion}` : ''}
        </p>

        {step === 0 ? (
          <div className="space-y-4">
            <div>
              <label htmlFor="an-goal" className="block text-sm font-medium">
                Qual é seu principal objetivo na corrida?
              </label>
              <input
                id="an-goal"
                type="text"
                required
                minLength={2}
                placeholder="Ex.: Completar 10 km abaixo de 50 min"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
              />
            </div>

            <div>
              <p className="mb-2 text-sm font-medium">Dias disponíveis na semana</p>
              <div className="flex flex-wrap gap-2">
                {WEEKDAYS.map((day) => (
                  <button
                    key={day}
                    type="button"
                    aria-pressed={availableDays.includes(day)}
                    onClick={() => toggleDay(day)}
                    className={chipClass(availableDays.includes(day))}
                  >
                    {day}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {step === 1 ? (
          <div className="space-y-4">
            <div>
              <label htmlFor="an-practice-val" className="block text-sm font-medium">
                Há quanto tempo você treina corrida?
              </label>
              <div className="mt-1.5 flex items-center gap-2">
                <input
                  id="an-practice-val"
                  type="text"
                  inputMode="numeric"
                  value={practiceValue}
                  onChange={(e) => setPracticeValue(e.target.value.replace(/\D/g, '').slice(0, 3))}
                  className="h-10 w-24 rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm tabular-nums"
                />
                <div className="inline-flex rounded-[var(--radius-md)] bg-surface-muted p-1">
                  <button
                    type="button"
                    onClick={() => setPracticeUnit('months')}
                    className={`rounded-[var(--radius-sm)] px-3 py-1.5 text-xs font-semibold ${
                      practiceUnit === 'months'
                        ? 'bg-surface text-foreground'
                        : 'text-muted-foreground'
                    }`}
                  >
                    Meses
                  </button>
                  <button
                    type="button"
                    onClick={() => setPracticeUnit('years')}
                    className={`rounded-[var(--radius-sm)] px-3 py-1.5 text-xs font-semibold ${
                      practiceUnit === 'years'
                        ? 'bg-surface text-foreground'
                        : 'text-muted-foreground'
                    }`}
                  >
                    Anos
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="an-hist" className="block text-sm font-medium">
                Histórico resumido de provas (opcional)
              </label>
              <textarea
                id="an-hist"
                rows={2}
                placeholder="Ex.: Já corri duas provas de 5 km e uma de 10 km"
                value={runningHistory}
                onChange={(e) => setRunningHistory(e.target.value)}
                className="mt-1.5 w-full rounded-[var(--radius-md)] border border-border bg-background p-3 text-sm"
              />
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-4">
            <div>
              <p className="mb-2 text-sm font-medium">Tempo disponível por treino</p>
              <div className="flex flex-wrap gap-2">
                {SESSION_PRESETS.map((p) => {
                  const selected = totalSessionMinutes === p.minutes;
                  return (
                    <button
                      key={p.label}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        setSessionHours(Math.floor(p.minutes / 60));
                        setSessionMins(p.minutes % 60);
                      }}
                      className={chipClass(selected)}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid max-w-xs grid-cols-2 gap-3">
              <div>
                <label htmlFor="an-hours" className="block text-xs text-muted-foreground">
                  Horas
                </label>
                <select
                  id="an-hours"
                  value={sessionHours}
                  onChange={(e) => setSessionHours(Number(e.target.value))}
                  className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-2 text-sm tabular-nums"
                >
                  {[0, 1, 2, 3, 4].map((h) => (
                    <option key={h} value={h}>{h} h</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="an-mins" className="block text-xs text-muted-foreground">
                  Minutos
                </label>
                <select
                  id="an-mins"
                  value={sessionMins}
                  onChange={(e) => setSessionMins(Number(e.target.value))}
                  className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-2 text-sm tabular-nums"
                >
                  {[0, 15, 30, 45].map((m) => (
                    <option key={m} value={m}>{m} min</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-4">
            <div>
              <p className="mb-2 text-sm font-medium">Sono (média por noite)</p>
              <div className="flex flex-wrap gap-2">
                {SLEEP_HOURS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    aria-pressed={sleepHours === opt}
                    onClick={() => setSleepHours(opt)}
                    className={chipClass(sleepHours === opt)}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-medium">Qualidade do sono</p>
              <div className="flex flex-wrap gap-2">
                {SLEEP_QUALITY.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    aria-pressed={sleepQuality === opt}
                    onClick={() => setSleepQuality(opt)}
                    className={chipClass(sleepQuality === opt)}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-medium">Rotina / Trabalho</p>
              <div className="flex flex-wrap gap-2">
                {WORK_ROUTINES.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    aria-pressed={workRoutine === opt}
                    onClick={() => setWorkRoutine(opt)}
                    className={chipClass(workRoutine === opt)}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="an-injuries" className="block text-sm font-medium">
                Histórico de lesões, cirurgias ou observações (opcional)
              </label>
              <textarea
                id="an-injuries"
                rows={3}
                placeholder="Ex.: Tendinite no joelho direito em 2024, já recuperada"
                value={injuriesNotes}
                onChange={(e) => setInjuriesNotes(e.target.value)}
                className="mt-1.5 w-full rounded-[var(--radius-md)] border border-border bg-background p-3 text-sm"
              />
            </div>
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
            disabled={step === 0 || saving}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
          >
            Anterior
          </Button>
          {step < STEPS.length - 1 ? (
            <Button
              key="btn-next-step"
              type="button"
              size="sm"
              disabled={saving}
              onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
            >
              Próxima etapa
            </Button>
          ) : (
            <Button
              key="btn-finish-anamnesis"
              type="button"
              size="sm"
              disabled={saving}
              onClick={handleSave}
            >
              {saving ? 'Salvando...' : 'Concluir anamnese'}
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
