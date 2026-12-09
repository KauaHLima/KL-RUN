'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { registerAthleteSelfAction } from '@/modules/auth/actions';
import { EmailAuthDivider, GoogleAuthButton } from '@/modules/auth/ui/google-auth-button';

export function AthleteSignupForm() {
  const router = useRouter();
  const [fullName, setFullName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [birthDate, setBirthDate] = React.useState('');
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
      const res = await registerAthleteSelfAction({
        fullName,
        email,
        password,
        birthDate,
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
      router.push('/onboarding?mode=athlete');
      router.refresh();
    } catch {
      setLoading(false);
      setFeedback({ type: 'error', text: 'Falha de conexão ao criar conta.' });
    }
  }

  return (
    <section className="rounded-[var(--radius-lg)] border border-border bg-surface p-6">
      <GoogleAuthButton
        next="/onboarding?mode=athlete"
        disabled={loading}
        onError={(text) => setFeedback({ type: 'error', text })}
      />
      <EmailAuthDivider />

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="ath-name" className="block text-sm font-medium">Nome completo</label>
          <input
            id="ath-name"
            required
            minLength={2}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
          />
        </div>
        <div>
          <label htmlFor="ath-email" className="block text-sm font-medium">E-mail</label>
          <input
            id="ath-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
          />
        </div>
        <div>
          <label htmlFor="ath-pass" className="block text-sm font-medium">Senha (mín. 8 caracteres)</label>
          <input
            id="ath-pass"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
          />
        </div>
        <div>
          <label htmlFor="ath-birth" className="block text-sm font-medium">Data de nascimento</label>
          <input
            id="ath-birth"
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
            <Link href="/termos" prefetch={true} className="text-primary underline">Termos de Uso</Link> e a{' '}
            <Link href="/privacidade" prefetch={true} className="text-primary underline">Política de Privacidade</Link>.
          </span>
        </label>

        {feedback ? (
          <p role={feedback.type === 'error' ? 'alert' : 'status'} className={`text-sm ${feedback.type === 'error' ? 'text-destructive' : 'text-primary'}`}>
            {feedback.text}
          </p>
        ) : null}

        <Button type="submit" disabled={loading} className="w-full">
          {loading ? 'Criando conta...' : 'Criar conta como Atleta'}
        </Button>
      </form>

      <div className="mt-4 text-center">
        <Link href="/login" prefetch={true} className="text-xs text-muted-foreground underline hover:text-foreground">
          Já tenho conta — Entrar
        </Link>
      </div>
    </section>
  );
}
