'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/state-panel';
import {
  deleteMinorAccountAction,
  setMinorHealthConsentAction,
  updateMinorSettingsAction,
} from '@/modules/guardian/actions';
import type { GuardianDependentView } from '@/modules/guardian/service';

export function GuardianDashboard({
  dependents,
}: {
  dependents: GuardianDependentView[];
}) {
  const [busy, setBusy] = React.useState(false);
  const [confirmations, setConfirmations] = React.useState<Record<string, string>>({});
  const [status, setStatus] = React.useState<{ type: 'ok' | 'error'; text: string } | null>(
    null,
  );

  if (dependents.length === 0) {
    return (
      <EmptyState
        title="Nenhum dependente verificado"
        description="Após a assessoria concluir a verificação do vínculo de responsável, os treinos e controles de privacidade aparecerão aqui."
      />
    );
  }

  return (
    <div className="space-y-6">
      {status ? (
        <p
          role={status.type === 'error' ? 'alert' : 'status'}
          className={`text-sm font-medium ${status.type === 'error' ? 'text-destructive' : 'text-primary'}`}
        >
          {status.text}
        </p>
      ) : null}

      {dependents.map((dep) => (
        <article
          key={dep.minorId}
          className="space-y-5 rounded-[var(--radius-lg)] border border-border bg-surface p-5"
        >
          <header className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold">{dep.minorName}</h2>
              <p className="text-xs text-muted-foreground">
                Vínculo: {dep.relation} • Verificado em {dep.verifiedAt.slice(0, 10)}
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant={dep.hasActiveHealthConsent ? 'destructive' : 'primary'}
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                const res = await setMinorHealthConsentAction({
                  orgId: dep.orgId,
                  minorId: dep.minorId,
                  grant: !dep.hasActiveHealthConsent,
                });
                setBusy(false);
                setStatus(
                  res.ok
                    ? {
                        type: 'ok',
                        text: dep.hasActiveHealthConsent
                          ? 'Consentimento de saúde revogado. O treinador não acessa mais os dados de saúde.'
                          : 'Consentimento de saúde concedido pelo responsável.',
                      }
                    : { type: 'error', text: res.message },
                );
              }}
            >
              {dep.hasActiveHealthConsent
                ? 'Revogar consentimento de saúde'
                : 'Conceder consentimento de saúde'}
            </Button>
          </header>

          <section className="space-y-2 rounded-[var(--radius-md)] border border-border bg-background p-4 text-xs">
            <p className="font-semibold text-foreground">Configurações protetivas (somente responsável)</p>
            <p className="text-muted-foreground">
              Visibilidade: <strong>{dep.settings.profileVisibility}</strong> • Stories:{' '}
              <strong>{dep.settings.storiesEnabled ? 'Ativo' : 'Desligado'}</strong> • Cupons:{' '}
              <strong>{dep.settings.couponsEnabled ? 'Ativo' : 'Desligado'}</strong> • Compartilhar fora:{' '}
              <strong>{dep.settings.shareExternal ? 'Ativo' : 'Desligado'}</strong>
            </p>
            <p className="text-muted-foreground">
              Silêncio noturno (21h–7h), ausência de DM entre atletas e bloqueio de ranking público são obrigatórios.
            </p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                const res = await updateMinorSettingsAction({
                  orgId: dep.orgId,
                  minorId: dep.minorId,
                  settings: {
                    ...dep.settings,
                    profileVisibility:
                      dep.settings.profileVisibility === 'private' ? 'org_only' : 'private',
                  },
                });
                setBusy(false);
                setStatus(
                  res.ok
                    ? { type: 'ok', text: 'Configuração protetiva atualizada.' }
                    : { type: 'error', text: res.message },
                );
              }}
            >
              Alternar visibilidade (privado / assessoria)
            </Button>
          </section>

          <div className="grid gap-4 sm:grid-cols-3 text-xs">
            <section>
              <h3 className="font-semibold">Treinos ({dep.workouts.length})</h3>
              <ul className="mt-1.5 space-y-1 text-muted-foreground">
                {dep.workouts.slice(0, 5).map((w) => (
                  <li key={w.id} className="tabular-nums">
                    {w.scheduledOn}: {w.title} ({w.status})
                  </li>
                ))}
              </ul>
            </section>
            <section>
              <h3 className="font-semibold">Atividades ({dep.activities.length})</h3>
              <ul className="mt-1.5 space-y-1 text-muted-foreground">
                {dep.activities.slice(0, 5).map((a) => (
                  <li key={a.id} className="tabular-nums">
                    {a.startedAt.slice(0, 10)}: {(a.distanceM / 1000).toFixed(1)} km
                  </li>
                ))}
              </ul>
            </section>
            <section>
              <h3 className="font-semibold">Feedbacks ({dep.feedbacks.length})</h3>
              <ul className="mt-1.5 space-y-1 text-muted-foreground">
                {dep.feedbacks.slice(0, 5).map((f) => (
                  <li key={f.id} className="tabular-nums">
                    Sensação {f.feeling}/6 {f.rpe ? `• RPE ${f.rpe}` : ''}
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section className="space-y-2 border-t border-border pt-3">
            <label htmlFor={`del-minor-${dep.minorId}`} className="block text-xs font-medium text-destructive">
              Excluir conta do dependente (digite EXCLUIR CONTA DO MENOR):
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id={`del-minor-${dep.minorId}`}
                value={confirmations[dep.minorId] ?? ''}
                onChange={(e) =>
                  setConfirmations((prev) => ({ ...prev, [dep.minorId]: e.target.value }))
                }
                placeholder="EXCLUIR CONTA DO MENOR"
                className="h-9 flex-1 rounded-[var(--radius-md)] border border-destructive/40 bg-background px-3 text-xs"
              />
              <Button
                type="button"
                size="sm"
                variant="destructive"
                disabled={busy || (confirmations[dep.minorId] ?? '').trim() !== 'EXCLUIR CONTA DO MENOR'}
                onClick={async () => {
                  setBusy(true);
                  const res = await deleteMinorAccountAction({
                    orgId: dep.orgId,
                    minorId: dep.minorId,
                    confirmation: confirmations[dep.minorId] ?? '',
                  });
                  setBusy(false);
                  setStatus(
                    res.ok
                      ? { type: 'ok', text: 'Conta do menor excluída com sucesso.' }
                      : { type: 'error', text: res.message },
                  );
                }}
              >
                Excluir conta do menor
              </Button>
            </div>
          </section>
        </article>
      ))}
    </div>
  );
}
