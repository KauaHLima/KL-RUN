'use client';

import * as React from 'react';
import Link from 'next/link';
import { EmptyState } from '@/components/ui/state-panel';
import type { AthleteProfileDetail } from '@/modules/coach/service';
import { TestsAndZonesPanel } from './tests-and-zones-panel';

type TabId = 'resumo' | 'anamnese' | 'provas' | 'zonas' | 'planilha';

const TABS: { id: TabId; label: string }[] = [
  { id: 'resumo', label: 'Resumo' },
  { id: 'anamnese', label: 'Anamnese' },
  { id: 'provas', label: 'Provas' },
  { id: 'zonas', label: 'Testes e zonas' },
  { id: 'planilha', label: 'Planilha' },
];

export function AthleteDetailTabs({ detail }: { detail: AthleteProfileDetail }) {
  const [tab, setTab] = React.useState<TabId>('resumo');

  return (
    <div className="space-y-6">
      <div role="tablist" aria-label="Seções da ficha do atleta" className="flex flex-wrap gap-1 border-b border-border pb-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-[var(--radius-md)] px-3 py-2 text-sm font-medium transition-colors ${
              tab === t.id
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-surface-muted hover:text-foreground'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'resumo' ? (
        <section className="rounded-[var(--radius-lg)] border border-border bg-surface p-5 text-sm space-y-2">
          <p><span className="text-muted-foreground">Nome:</span> <strong>{detail.fullName}</strong></p>
          <p><span className="text-muted-foreground">Fuso horário:</span> {detail.timezone}</p>
          <p><span className="text-muted-foreground">Provas cadastradas:</span> <span className="tabular-nums">{detail.goals.length}</span></p>
          <p><span className="text-muted-foreground">Versões de zonas:</span> <span className="tabular-nums">{detail.zoneSets.length}</span></p>
        </section>
      ) : null}

      {tab === 'anamnese' ? (
        detail.anamnesis.status === 'no_consent' ? (
          <section role="alert" className="rounded-[var(--radius-lg)] border border-destructive/40 bg-surface p-6">
            <h2 className="text-base font-semibold text-destructive">
              Acesso indisponível — consentimento LGPD ausente ou revogado
            </h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Este atleta não autorizou ou revogou o compartilhamento de dados de saúde (`health_data`). Nenhum dado de anamnese é exibido.
            </p>
          </section>
        ) : detail.anamnesis.status === 'empty' ? (
          <EmptyState
            title="Anamnese ainda não preenchida"
            description="Quando o atleta enviar a anamnese com consentimento ativo, ela será exibida aqui com registro em auditoria."
          />
        ) : (
          <section className="rounded-[var(--radius-lg)] border border-border bg-surface p-5 space-y-2 text-sm">
            <p className="text-xs text-muted-foreground">
              Versão {detail.anamnesis.version} — leitura registrada em trilha de auditoria (LGPD art. 11).
            </p>
            <dl className="divide-y divide-border">
              {Object.entries(detail.anamnesis.answers).map(([k, v]) => (
                <div key={k} className="flex justify-between py-2">
                  <dt className="font-medium">{k}</dt>
                  <dd className="text-muted-foreground">{String(v)}</dd>
                </div>
              ))}
            </dl>
          </section>
        )
      ) : null}

      {tab === 'provas' ? (
        detail.goals.length === 0 ? (
          <EmptyState title="Sem provas-alvo" description="As provas cadastradas pelo atleta ou treinador aparecerão aqui." />
        ) : (
          <ul className="divide-y divide-border rounded-[var(--radius-lg)] border border-border bg-surface text-sm">
            {detail.goals.map((g) => (
              <li key={g.id} className="flex justify-between px-4 py-3 tabular-nums">
                <span className="font-medium">{g.name}</span>
                <span className="text-muted-foreground">{g.raceDate} • {g.distanceM / 1000} km</span>
              </li>
            ))}
          </ul>
        )
      ) : null}

      {tab === 'zonas' ? (
        <TestsAndZonesPanel
          athleteId={detail.athleteId}
          tests={detail.fitnessTests}
          zoneSets={detail.zoneSets}
        />
      ) : null}

      {tab === 'planilha' ? (
        detail.plans.length === 0 ? (
          <EmptyState title="Nenhuma planilha vinculada" description="Crie uma planilha ou copie um modelo na aba Planilhas." />
        ) : (
          <ul className="divide-y divide-border rounded-[var(--radius-lg)] border border-border bg-surface text-sm">
            {detail.plans.map((p) => (
              <li key={p.id} className="flex items-center justify-between px-4 py-3">
                <div>
                  <Link href={`/planilhas/${p.id}`} className="font-medium text-primary hover:underline">
                    {p.name}
                  </Link>
                  <p className="tabular-nums text-xs text-muted-foreground">
                    {p.startsOn} até {p.endsOn}
                  </p>
                </div>
                <span className="rounded-full border border-border px-2.5 py-0.5 text-xs">
                  {p.status}
                </span>
              </li>
            ))}
          </ul>
        )
      ) : null}
    </div>
  );
}
