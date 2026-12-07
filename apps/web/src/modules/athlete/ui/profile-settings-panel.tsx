'use client';

import * as React from 'react';
import Link from 'next/link';
import { PRIVACY_RADIUS_LIMITS } from '@/domain/athlete/anamnesis';
import { Button } from '@/components/ui/button';
import {
  signOutAthleteAction,
  toggleHealthConsentAction,
  updateAthleteProfileAction,
  upsertGoalAction,
} from '@/modules/athlete/actions';
import {
  deleteMyAccountAction,
  exportMyDataAction,
} from '@/modules/lgpd/actions';
import type { AthleteGoalView } from '@/modules/athlete/service';

export function ProfileSettingsPanel({
  initialFullName,
  initialTimezone,
  initialPrivacyRadiusM,
  initialHealthConsent,
  latestAnamnesisVersion,
  goals,
}: {
  initialFullName: string;
  initialTimezone: string;
  initialPrivacyRadiusM: number;
  initialHealthConsent: boolean;
  latestAnamnesisVersion: number;
  goals: AthleteGoalView[];
}) {
  const [fullName, setFullName] = React.useState(initialFullName);
  const [timezone, setTimezone] = React.useState(initialTimezone);
  const [privacyRadiusM, setPrivacyRadiusM] = React.useState(initialPrivacyRadiusM);
  const [healthConsent, setHealthConsent] = React.useState(initialHealthConsent);

  const [goalName, setGoalName] = React.useState('');
  const [goalDate, setGoalDate] = React.useState('');
  const [goalDistanceM, setGoalDistanceM] = React.useState(10000);
  const [deleteConfirm, setDeleteConfirm] = React.useState('');
  const [feedback, setFeedback] = React.useState<{ type: 'ok' | 'error'; text: string } | null>(
    null,
  );
  const [saving, setSaving] = React.useState(false);

  async function handleSaveProfile(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFeedback(null);
    const res = await updateAthleteProfileAction({ fullName, timezone, privacyRadiusM });
    setSaving(false);
    setFeedback(
      res.ok
        ? { type: 'ok', text: 'Configurações atualizadas.' }
        : { type: 'error', text: res.message },
    );
  }

  async function handleToggleConsent() {
    setSaving(true);
    setFeedback(null);
    const next = !healthConsent;
    const res = await toggleHealthConsentAction({ grant: next });
    setSaving(false);
    if (!res.ok) {
      setFeedback({ type: 'error', text: res.message });
      return;
    }
    setHealthConsent(next);
    setFeedback({
      type: 'ok',
      text: next
        ? 'Consentimento de dados de saúde ativado.'
        : 'Consentimento revogado. Seu treinador não vê mais sua anamnese nem dados de saúde.',
    });
  }

  async function handleSaveGoal(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFeedback(null);
    const res = await upsertGoalAction({
      name: goalName,
      raceDate: goalDate,
      distanceM: goalDistanceM,
    });
    setSaving(false);
    if (!res.ok) {
      setFeedback({ type: 'error', text: res.message });
      return;
    }
    setGoalName('');
    setGoalDate('');
    setFeedback({ type: 'ok', text: 'Prova-alvo cadastrada.' });
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSaveProfile}
        className="space-y-4 rounded-[var(--radius-lg)] border border-border bg-surface p-5"
      >
        <h2 className="text-base font-semibold">Dados e privacidade</h2>
        <div>
          <label htmlFor="prof-name" className="block text-xs font-medium">Nome completo</label>
          <input
            id="prof-name"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="prof-tz" className="block text-xs font-medium">Fuso horário</label>
            <select
              id="prof-tz"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-2 text-sm"
            >
              <option value="America/Sao_Paulo">Brasília (America/Sao_Paulo)</option>
              <option value="America/Manaus">Manaus (America/Manaus)</option>
              <option value="America/Fortaleza">Fortaleza (America/Fortaleza)</option>
              <option value="America/Rio_Branco">Rio Branco (America/Rio_Branco)</option>
            </select>
          </div>
          <div>
            <label htmlFor="prof-radius" className="block text-xs font-medium">
              Raio de privacidade da rota ({PRIVACY_RADIUS_LIMITS.minM}–{PRIVACY_RADIUS_LIMITS.maxM} m)
            </label>
            <input
              id="prof-radius"
              type="number"
              min={PRIVACY_RADIUS_LIMITS.minM}
              max={PRIVACY_RADIUS_LIMITS.maxM}
              value={privacyRadiusM}
              onChange={(e) => setPrivacyRadiusM(Number(e.target.value))}
              className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm tabular-nums"
            />
          </div>
        </div>
        <Button type="submit" size="sm" disabled={saving}>
          Salvar perfil
        </Button>
      </form>

      <section className="space-y-3 rounded-[var(--radius-lg)] border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">Anamnese e consentimento LGPD</h2>
            <p className="text-xs text-muted-foreground">
              Versão atual: {latestAnamnesisVersion} • Compartilhamento de saúde:{' '}
              <strong>{healthConsent ? 'Ativo' : 'Revogado'}</strong>
            </p>
          </div>
          <Link
            href="/perfil/anamnese"
            className="inline-flex h-9 items-center rounded-[var(--radius-md)] border border-border px-3 text-xs font-semibold hover:bg-surface-muted"
          >
            Preencher / atualizar anamnese
          </Link>
        </div>
        <Button
          type="button"
          size="sm"
          variant={healthConsent ? 'destructive' : 'primary'}
          disabled={saving}
          onClick={handleToggleConsent}
        >
          {healthConsent ? 'Revogar consentimento de saúde' : 'Conceder consentimento de saúde'}
        </Button>
      </section>

      <form
        onSubmit={handleSaveGoal}
        className="space-y-3 rounded-[var(--radius-lg)] border border-border bg-surface p-5"
      >
        <h2 className="text-base font-semibold">Provas-alvo</h2>
        {goals.length > 0 ? (
          <ul className="divide-y divide-border text-sm">
            {goals.map((g) => (
              <li key={g.id} className="flex justify-between py-2 tabular-nums">
                <span className="font-medium">{g.name} ({g.distanceM / 1000} km)</span>
                <span className="text-xs text-muted-foreground">
                  {g.raceDate} • {g.countdownDays >= 0 ? `Faltam ${g.countdownDays} d` : 'Realizada'}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="grid gap-2 sm:grid-cols-3">
          <input
            aria-label="Nome da prova"
            required
            placeholder="Nome da prova"
            value={goalName}
            onChange={(e) => setGoalName(e.target.value)}
            className="h-9 rounded-[var(--radius-md)] border border-border bg-background px-2.5 text-sm"
          />
          <input
            aria-label="Data da prova"
            type="date"
            required
            value={goalDate}
            onChange={(e) => setGoalDate(e.target.value)}
            className="h-9 rounded-[var(--radius-md)] border border-border bg-background px-2.5 text-sm"
          />
          <input
            aria-label="Distância em metros"
            type="number"
            min={1000}
            required
            value={goalDistanceM}
            onChange={(e) => setGoalDistanceM(Number(e.target.value))}
            className="h-9 rounded-[var(--radius-md)] border border-border bg-background px-2.5 text-sm tabular-nums"
          />
        </div>
        <Button type="submit" size="sm" variant="outline" disabled={saving}>
          Adicionar prova-alvo
        </Button>
      </form>

      <section className="space-y-4 rounded-[var(--radius-lg)] border border-border bg-surface p-5">
        <h2 className="text-base font-semibold">Direitos LGPD e sessão</h2>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              const res = await exportMyDataAction();
              setSaving(false);
              if (!res.ok || !res.data) {
                setFeedback({ type: 'error', text: res.ok ? 'Falha na exportação.' : res.message });
                return;
              }
              const blob = new Blob([JSON.stringify(res.data, null, 2)], {
                type: 'application/json',
              });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `cadencia-dados-${new Date().toISOString().slice(0, 10)}.json`;
              a.click();
              URL.revokeObjectURL(url);
              setFeedback({ type: 'ok', text: 'Exportação JSON concluída e registrada em auditoria.' });
            }}
          >
            Exportar meus dados (JSON)
          </Button>
          <form action={signOutAthleteAction}>
            <Button type="submit" size="sm" variant="ghost">
              Sair
            </Button>
          </form>
        </div>

        <div className="space-y-2 border-t border-border pt-3">
          <label htmlFor="delete-confirm" className="block text-xs font-medium text-destructive">
            Para excluir sua conta definitivamente, digite EXCLUIR MINHA CONTA:
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="delete-confirm"
              type="text"
              value={deleteConfirm}
              onChange={(e) => setDeleteConfirm(e.target.value)}
              placeholder="EXCLUIR MINHA CONTA"
              className="h-9 flex-1 rounded-[var(--radius-md)] border border-destructive/40 bg-background px-3 text-xs"
            />
            <Button
              type="button"
              size="sm"
              variant="destructive"
              disabled={saving || deleteConfirm.trim() !== 'EXCLUIR MINHA CONTA'}
              onClick={async () => {
                setSaving(true);
                const res = await deleteMyAccountAction({ confirmation: deleteConfirm });
                setSaving(false);
                if (res && !res.ok) {
                  setFeedback({ type: 'error', text: res.message });
                }
              }}
            >
              Excluir minha conta
            </Button>
          </div>
        </div>
      </section>

      {feedback ? (
        <p
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`text-sm ${feedback.type === 'error' ? 'text-destructive' : 'text-primary'}`}
        >
          {feedback.text}
        </p>
      ) : null}
    </div>
  );
}
