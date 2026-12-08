'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import {
  completeGoogleOnboardingAction,
  signOutAction,
} from '@/modules/auth/actions';

export function OnboardingForm({
  initialFullName,
  userEmail,
}: {
  initialFullName: string;
  userEmail: string | null;
}) {
  const router = useRouter();
  const [fullName, setFullName] = React.useState(initialFullName);
  const [birthDate, setBirthDate] = React.useState('');
  const [orgName, setOrgName] = React.useState('');
  const [termsAccepted, setTermsAccepted] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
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

  return (
    <section className="rounded-[var(--radius-lg)] border border-border bg-surface p-6">
      {userEmail ? (
        <div className="mb-4 rounded-[var(--radius-md)] border border-border bg-background px-3 py-2 text-xs text-muted-foreground">
          Conta conectada: <strong className="text-foreground">{userEmail}</strong>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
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
