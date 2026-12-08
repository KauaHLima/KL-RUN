'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { registerOwnerAction } from '@/modules/auth/actions';
import { EmailAuthDivider, GoogleAuthButton } from '@/modules/auth/ui/google-auth-button';

export function OwnerSignupForm() {
  const router = useRouter();
  const [fullName, setFullName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [birthDate, setBirthDate] = React.useState('');
  const [orgName, setOrgName] = React.useState('');
  const [termsAccepted, setTermsAccepted] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ type: 'ok' | 'error'; text: string } | null>(
    null,
  );

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setFeedback(null);

    try {
      const res = await registerOwnerAction({
        fullName,
        email,
        password,
        birthDate,
        orgName,
        termsAccepted,
        origin: window.location.origin,
      });
      setLoading(false);

      if (!res.ok) {
        setFeedback({ type: 'error', text: res.message });
        return;
      }

      if (res.data?.needsEmailConfirmation) {
        setFeedback({ type: 'ok', text: res.message ?? 'Confirme seu e-mail para continuar.' });
        return;
      }

      router.push('/atletas');
      router.refresh();
    } catch {
      setLoading(false);
      setFeedback({
        type: 'error',
        text: 'Falha de conexão ao criar conta. Verifique sua internet e tente novamente.',
      });
    }
  }

  return (
    <section className="rounded-[var(--radius-lg)] border border-border bg-surface p-6">
      <GoogleAuthButton
        disabled={loading}
        onError={(text) => setFeedback({ type: 'error', text })}
      />

      <EmailAuthDivider />

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="own-name" className="block text-sm font-medium">
            Nome completo
          </label>
          <input
            id="own-name"
            required
            minLength={2}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
          />
        </div>

        <div>
          <label htmlFor="own-email" className="block text-sm font-medium">
            E-mail
          </label>
          <input
            id="own-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
          />
        </div>

        <div>
          <label htmlFor="own-password" className="block text-sm font-medium">
            Senha (mín. 8 caracteres)
          </label>
          <input
            id="own-password"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
          />
        </div>

        <div>
          <label htmlFor="own-birth" className="block text-sm font-medium">
            Data de nascimento
          </label>
          <input
            id="own-birth"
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
          <label htmlFor="own-org-name" className="block text-sm font-medium">
            Nome da assessoria
          </label>
          <input
            id="own-org-name"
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

        {feedback ? (
          <p
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`text-sm ${feedback.type === 'error' ? 'text-destructive' : 'text-primary'}`}
          >
            {feedback.text}
          </p>
        ) : null}

        <Button type="submit" disabled={loading} className="w-full">
          {loading ? 'Criando conta...' : 'Criar conta e assessoria'}
        </Button>
      </form>

      <div className="mt-4 text-center">
        <Link
          href="/login"
          prefetch={true}
          className="text-xs text-muted-foreground underline hover:text-foreground"
        >
          Já tenho conta — Entrar
        </Link>
      </div>
    </section>
  );
}
