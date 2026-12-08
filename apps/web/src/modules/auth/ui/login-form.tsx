'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import messages from '@/messages/pt-BR.json';
import { Button } from '@/components/ui/button';
import { createSupabaseBrowserClient } from '@/lib/supabase/browser';
import {
  sendMagicLinkAction,
  signInWithPasswordAction,
} from '@/modules/auth/actions';

export function LoginForm() {
  const router = useRouter();
  const [mode, setMode] = React.useState<'password' | 'magic'>('password');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ type: 'ok' | 'error'; text: string } | null>(
    null,
  );

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setFeedback(null);

    const result =
      mode === 'password'
        ? await signInWithPasswordAction({ email, password })
        : await sendMagicLinkAction({ email });

    setLoading(false);
    if (!result.ok) {
      setFeedback({ type: 'error', text: result.message });
      return;
    }

    if (mode === 'password') {
      const target =
        result.data && 'redirectTo' in result.data ? result.data.redirectTo : '/assessoria';
      router.push(target);
      router.refresh();
      return;
    }

    setFeedback({ type: 'ok', text: result.message ?? '' });
  }

  async function handleGoogleLogin() {
    setLoading(true);
    setFeedback(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) {
        setLoading(false);
        setFeedback({ type: 'error', text: 'Não foi possível iniciar o login com Google.' });
      }
    } catch {
      setLoading(false);
      setFeedback({ type: 'error', text: 'Credenciais públicas do Supabase não configuradas.' });
    }
  }

  return (
    <section className="rounded-[var(--radius-lg)] border border-border bg-surface p-6">
      <div className="mb-5 grid grid-cols-2 gap-1 rounded-[var(--radius-md)] bg-surface-muted p-1">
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

        <div className="relative py-1 text-center text-xs text-muted-foreground">
          <span>ou</span>
        </div>

        <Button
          type="button"
          variant="outline"
          disabled={loading}
          onClick={handleGoogleLogin}
          className="w-full"
        >
          Continuar com Google
        </Button>
      </form>

      <div className="mt-4 flex flex-col items-center gap-2 text-center">
        <Link
          href="/recuperar-senha"
          className="text-xs font-medium text-muted-foreground underline hover:text-foreground"
        >
          {messages.auth.forgotPasswordLink}
        </Link>
        <Link
          href="/cadastro"
          className="text-xs font-semibold text-primary underline hover:opacity-80"
        >
          Criar conta (nova assessoria)
        </Link>
      </div>
    </section>
  );
}
