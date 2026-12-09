'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  completeGoogleOnboardingAction,
  signOutAction,
} from '@/modules/auth/actions';

interface OrgSearchItem {
  id: string;
  name: string;
  slug: string;
}

export function OnboardingForm({
  initialFullName,
  userEmail,
  initialMode = 'owner',
  initialPendingOrgName = null,
}: {
  initialFullName: string;
  userEmail: string | null;
  initialMode?: 'owner' | 'athlete';
  initialPendingOrgName?: string | null;
}) {
  const router = useRouter();
  const [mode, setMode] = React.useState<'owner' | 'athlete'>(initialMode);
  const [pendingOrgName, setPendingOrgName] = React.useState<string | null>(
    initialPendingOrgName,
  );

  // Estado para busca de assessoria (Atleta)
  const [orgQuery, setOrgQuery] = React.useState('');
  const [orgResults, setOrgResults] = React.useState<OrgSearchItem[]>([]);
  const [searching, setSearching] = React.useState(false);

  // Estado para criação de assessoria (Owner)
  const [fullName, setFullName] = React.useState(initialFullName);
  const [birthDate, setBirthDate] = React.useState('');
  const [orgName, setOrgName] = React.useState('');
  const [termsAccepted, setTermsAccepted] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (mode !== 'athlete' || pendingOrgName) return;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/orgs/search?q=${encodeURIComponent(orgQuery)}`);
        const json = (await res.json().catch(() => null)) as
          | { organizations?: OrgSearchItem[] }
          | null;
        setOrgResults(json?.organizations ?? []);
      } catch {
        setOrgResults([]);
      } finally {
        setSearching(false);
      }
    }, 200);
    return () => window.clearTimeout(timer);
  }, [mode, orgQuery, pendingOrgName]);

  async function handleRequestJoin(org: OrgSearchItem) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/orgs/request-join', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ orgId: org.id }),
      });
      const json = (await res.json().catch(() => null)) as
        | { ok?: boolean; orgName?: string; error?: string }
        | null;
      setLoading(false);
      if (!res.ok || !json?.ok) {
        setError(json?.error ?? 'Não foi possível enviar sua solicitação.');
        return;
      }
      setPendingOrgName(json.orgName ?? org.name);
      router.refresh();
    } catch {
      setLoading(false);
      setError('Falha de conexão ao enviar solicitação.');
    }
  }

  async function handleSubmitOwner(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    const res = await completeGoogleOnboardingAction({
      fullName,
      birthDate,
      orgName,
      termsAccepted,
    });
    setLoading(false);

    if (!res.ok) {
      setError(res.message);
      return;
    }

    router.push(res.data?.redirectTo ?? '/atletas');
    router.refresh();
  }

  if (pendingOrgName) {
    return (
      <section className="space-y-4 rounded-[var(--radius-lg)] border border-border bg-surface p-6">
        <p className="text-sm font-semibold text-foreground">
          Solicitação enviada — aguardando aprovação da assessoria {pendingOrgName}.
        </p>
        <p className="text-xs text-muted-foreground">
          Assim que seu treinador aprovar seu acesso, você entrará automaticamente na sua área de
          treinos.
        </p>
        <div className="flex items-center justify-between border-t border-border pt-3">
          <Button type="button" size="sm" variant="outline" onClick={() => router.refresh()}>
            Verificar aprovação
          </Button>
          <form action={signOutAction}>
            <button
              type="submit"
              className="text-xs text-muted-foreground underline hover:text-foreground"
            >
              Sair
            </button>
          </form>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-[var(--radius-lg)] border border-border bg-surface p-6">
      {userEmail ? (
        <div className="mb-4 rounded-[var(--radius-md)] border border-border bg-background px-3 py-2 text-xs text-muted-foreground">
          Conta conectada: <strong className="text-foreground">{userEmail}</strong>
        </div>
      ) : null}

      <div className="mb-5 grid grid-cols-2 gap-1 rounded-[var(--radius-md)] bg-surface-muted p-1">
        <button
          type="button"
          onClick={() => {
            setMode('athlete');
            setError(null);
          }}
          className={`rounded-[var(--radius-sm)] py-2 text-xs font-semibold ${
            mode === 'athlete' ? 'bg-surface text-foreground' : 'text-muted-foreground'
          }`}
        >
          Sou Atleta
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('owner');
            setError(null);
          }}
          className={`rounded-[var(--radius-sm)] py-2 text-xs font-semibold ${
            mode === 'owner' ? 'bg-surface text-foreground' : 'text-muted-foreground'
          }`}
        >
          Sou Treinador / Dono
        </button>
      </div>

      {mode === 'athlete' ? (
        <div className="space-y-4">
          <div>
            <label htmlFor="org-search-q" className="block text-sm font-medium">
              Qual é a sua assessoria?
            </label>
            <div className="relative mt-1.5">
              <Search
                className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                id="org-search-q"
                type="search"
                placeholder="Digite o nome da sua assessoria..."
                value={orgQuery}
                onChange={(e) => setOrgQuery(e.target.value)}
                className="h-10 w-full rounded-[var(--radius-md)] border border-border bg-background pr-3 pl-9 text-sm"
              />
            </div>
          </div>

          {searching ? (
            <p className="text-xs text-muted-foreground">Buscando assessorias...</p>
          ) : orgResults.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Nenhuma assessoria encontrada. Peça o nome exato ou link de convite ao seu treinador.
            </p>
          ) : (
            <ul className="divide-y divide-border rounded-[var(--radius-md)] border border-border bg-background">
              {orgResults.map((org) => (
                <li
                  key={org.id}
                  className="flex items-center justify-between gap-2 px-3 py-2.5 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-foreground">{org.name}</p>
                    <p className="truncate text-xs text-muted-foreground">@{org.slug}</p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    disabled={loading}
                    onClick={() => handleRequestJoin(org)}
                  >
                    Solicitar entrada
                  </Button>
                </li>
              ))}
            </ul>
          )}

          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
        </div>
      ) : (
        <form onSubmit={handleSubmitOwner} className="space-y-4">
          <div>
            <label htmlFor="onb-name" className="block text-sm font-medium">
              Nome completo
            </label>
            <input
              id="onb-name"
              type="text"
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
            />
          </div>

          <div>
            <label htmlFor="onb-birth" className="block text-sm font-medium">
              Data de nascimento
            </label>
            <input
              id="onb-birth"
              type="date"
              required
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Cadastro disponível para maiores de 18 anos.
            </p>
          </div>

          <div>
            <label htmlFor="onb-org" className="block text-sm font-medium">
              Nome da assessoria
            </label>
            <input
              id="onb-org"
              type="text"
              required
              minLength={2}
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              placeholder="Ex.: KL Running"
              className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
            />
          </div>

          <label className="flex items-start gap-2.5 text-xs">
            <input
              type="checkbox"
              required
              checked={termsAccepted}
              onChange={(e) => setTermsAccepted(e.target.checked)}
              className="mt-0.5 h-4 w-4"
            />
            <span>
              Li e aceito os{' '}
              <Link href="/termos" prefetch={true} className="text-primary underline">
                Termos de Uso
              </Link>{' '}
              e a{' '}
              <Link href="/privacidade" prefetch={true} className="text-primary underline">
                Política de Privacidade
              </Link>
              .
            </span>
          </label>

          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}

          <Button type="submit" disabled={loading} className="w-full">
            {loading ? 'Configurando assessoria...' : 'Criar minha assessoria'}
          </Button>
        </form>
      )}

      <div className="mt-4 border-t border-border pt-3 text-center">
        <form action={signOutAction}>
          <button
            type="submit"
            className="text-xs text-muted-foreground underline hover:text-foreground"
          >
            Sair e usar outra conta
          </button>
        </form>
      </div>
    </section>
  );
}
