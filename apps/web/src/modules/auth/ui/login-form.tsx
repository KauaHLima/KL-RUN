'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import messages from '@/messages/pt-BR.json';
import { Button } from '@/components/ui/button';
import {
  sendMagicLinkAction,
  signInWithPasswordAction,
} from '@/modules/auth/actions';
import { EmailAuthDivider, GoogleAuthButton } from '@/modules/auth/ui/google-auth-button';

export function LoginForm({
  nextPath,
  initialError,
}: {
  nextPath?: string | null;
  initialError?: string | null;
}) {
  const router = useRouter();
  const [mode, setMode] = React.useState<'password' | 'magic'>('password');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ type: 'ok' | 'error'; text: string } | null>(
    () => (initialError ? { type: 'error', text: initialError } : null),
  );

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setFeedback(null);

    try {
      const result =
        mode === 'password'
          ? await signInWithPasswordAction({ email, password })
          : await sendMagicLinkAction({ email, origin: window.location.origin });

      setLoading(false);
      if (!result.ok) {
        setFeedback({ type: 'error', text: result.message });
        return;
      }

      if (mode === 'password') {
        const target =
          result.data && 'redirectTo' in result.data ? result.data.redirectTo : '/atletas';
        router.push(target);
        router.refresh();
        return;
      }

      setFeedback({ type: 'ok', text: result.message ?? '' });
    } catch {
      setLoading(false);
      setFeedback({
        type: 'error',
        text: 'Falha de conexão ao autenticar. Verifique sua internet e tente novamente.',
      });
    }
  }

  return (
    <section className="rounded-[var(--radius-lg)] border border-border bg-surface p-6">
      <GoogleAuthButton
        next={nextPath}
        disabled={loading}
        onError={(text) => setFeedback({ type: 'error', text })}
      />

      <EmailAuthDivider />

      <div className="mb-4 grid grid-cols-2 gap-1 rounded-[var(--radius-md)] bg-surface-muted p-1">
        <button
          type="button"
          onClick={() => setMode('password')}
          className={`rounded-[var(--radius-sm)] py-2 text-xs font-semibold ${
            mode === 'password' ? 'bg-surface text-foreground' : 'text-muted-foreground'
          }`}
        >
          {messages.auth.passwordTab}
        </button>
        <button
          type="button"
          onClick={() => setMode('magic')}
          className={`rounded-[var(--radius-sm)] py-2 text-xs font-semibold ${
            mode === 'magic' ? 'bg-surface text-foreground' : 'text-muted-foreground'
          }`}
        >
          {messages.auth.magicLinkTab}
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="login-email" className="block text-sm font-medium">
            {messages.auth.emailLabel}
          </label>
          <input
            id="login-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
          />
        </div>

        {mode === 'password' ? (
          <div>
            <label htmlFor="login-password" className="block text-sm font-medium">
              {messages.auth.passwordLabel}
            </label>
            <input
              id="login-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
            />
          </div>
        ) : null}

        {feedback ? (
          <p
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`text-sm ${
              feedback.type === 'error' ? 'text-destructive' : 'text-primary'
            }`}
          >
            {feedback.text}
          </p>
        ) : null}

        <Button type="submit" disabled={loading} className="w-full">
          {loading
            ? messages.auth.submitting
            : mode === 'password'
              ? messages.auth.signInButton
              : messages.auth.sendMagicLinkButton}
        </Button>
      </form>

      <div className="mt-4 flex flex-col items-center gap-2 text-center">
        <Link
          href="/recuperar-senha"
          prefetch={true}
          className="text-xs font-medium text-muted-foreground underline hover:text-foreground"
        >
          {messages.auth.forgotPasswordLink}
        </Link>
        <div className="flex w-full flex-col gap-1.5 border-t border-border pt-3">
          <Link
            href="/cadastro/atleta"
            prefetch={true}
            className="text-xs font-semibold text-primary underline hover:opacity-80"
          >
            Criar conta como Atleta
          </Link>
          <Link
            href="/cadastro"
            prefetch={true}
            className="text-xs font-medium text-muted-foreground underline hover:text-foreground"
          >
            Criar conta para Assessoria (Treinador)
          </Link>
        </div>
      </div>
    </section>
  );
}
