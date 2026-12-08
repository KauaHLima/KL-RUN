'use client';

import * as React from 'react';
import { LogOut } from 'lucide-react';
import { ThemePicker } from '@/components/theme-picker';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/state-panel';
import { signOutAction } from '@/modules/auth/actions';
import type { OrgBillingOverview } from '@/modules/billing/service';
import { BillingPanel } from '@/modules/billing/ui/billing-panel';
import { OwnerOrgPanel } from '@/modules/organizations/ui/owner-org-panel';

export type SettingsTabKey = 'geral' | 'equipe' | 'assinatura';

export function SettingsTabs({
  initialTab,
  userName,
  userEmail,
  orgId,
  orgName,
  role,
  billingOverview,
}: {
  initialTab: SettingsTabKey;
  userName: string;
  userEmail: string | null;
  orgId: string | null;
  orgName: string | null;
  role: string | null;
  billingOverview: OrgBillingOverview | null;
}) {
  const canManageTeam = role === 'owner' || !orgId;
  const canManageBilling = role === 'owner' && Boolean(orgId);

  const tabs: Array<{ key: SettingsTabKey; label: string }> = [
    { key: 'geral', label: 'Geral e Tema' },
    ...(canManageTeam ? [{ key: 'equipe' as const, label: 'Equipe' }] : []),
    ...(canManageBilling ? [{ key: 'assinatura' as const, label: 'Assinatura' }] : []),
  ];

  const resolvedInitial: SettingsTabKey = tabs.some((t) => t.key === initialTab)
    ? initialTab
    : 'geral';
  const [activeTab, setActiveTab] = React.useState<SettingsTabKey>(resolvedInitial);

  const roleLabel =
    role === 'owner'
      ? 'Dono da assessoria'
      : role === 'coach'
        ? 'Treinador'
        : 'Cadastro pendente';

  return (
    <div className="space-y-6">
      <div
        role="tablist"
        aria-label="Abas de configurações"
        className="flex flex-wrap gap-1 border-b border-border pb-2"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.key)}
              className={`rounded-[var(--radius-md)] px-3.5 py-2 text-sm font-medium transition-colors ${
                active
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-surface-muted hover:text-foreground'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'geral' ? (
        <section className="max-w-2xl space-y-5 rounded-[var(--radius-lg)] border border-border bg-surface p-6">
          <div className="space-y-1">
            <h2 className="text-base font-semibold">Conta e assessoria</h2>
            <p className="text-sm text-muted-foreground">
              Informações da sua sessão ativa na plataforma KLOOP.
            </p>
          </div>

          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div className="rounded-[var(--radius-md)] border border-border bg-background p-3">
              <dt className="text-xs text-muted-foreground">Usuário</dt>
              <dd className="mt-0.5 font-medium">{userName}</dd>
              {userEmail ? <dd className="text-xs text-muted-foreground">{userEmail}</dd> : null}
            </div>
            <div className="rounded-[var(--radius-md)] border border-border bg-background p-3">
              <dt className="text-xs text-muted-foreground">Assessoria</dt>
              <dd className="mt-0.5 font-medium">{orgName ?? 'Ainda não configurada'}</dd>
              <dd className="text-xs text-muted-foreground">{roleLabel}</dd>
            </div>
          </dl>

          <div className="border-t border-border pt-4">
            <ThemePicker />
          </div>

          <div className="border-t border-border pt-4">
            <form action={signOutAction}>
              <Button type="submit" variant="outline" size="sm" className="gap-2">
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Sair da conta</span>
              </Button>
            </form>
          </div>
        </section>
      ) : null}

      {activeTab === 'equipe' && canManageTeam ? (
        <div className="max-w-2xl">
          <OwnerOrgPanel initialOrgId={orgId} />
        </div>
      ) : null}

      {activeTab === 'assinatura' && canManageBilling ? (
        <div className="max-w-3xl">
          {billingOverview ? (
            <BillingPanel overview={billingOverview} />
          ) : (
            <ErrorState
              title="Assinatura indisponível no momento"
              description="Não foi possível carregar os dados de cobrança da assessoria."
            />
          )}
        </div>
      ) : null}
    </div>
  );
}
