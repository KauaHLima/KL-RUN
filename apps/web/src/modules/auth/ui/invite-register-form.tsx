'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import messages from '@/messages/pt-BR.json';
import { Button } from '@/components/ui/button';
import {
  acceptInvitationForCurrentUserAction,
  registerByInvitationAction,
} from '@/modules/auth/actions';
import { EmailAuthDivider, GoogleAuthButton } from '@/modules/auth/ui/google-auth-button';

export function InviteRegisterForm({
  token,
  authenticatedUser = null,
}: {
  token: string;
  authenticatedUser?: { fullName: string; email: string | null } | null;
}) {
  const router = useRouter();
  const [fullName, setFullName] = React.useState(authenticatedUser?.fullName ?? '');
  const [email, setEmail] = React.useState(authenticatedUser?.email ?? '');
  const [password, setPassword] = React.useState('');
  const [birthDate, setBirthDate] = React.useState('');
  const [termsAccepted, setTermsAccepted] = React.useState(false);
  const [healthDataAccepted, setHealthDataAccepted] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    const result = authenticatedUser
      ? await acceptInvitationForCurrentUserAction({
          token,
          fullName,
          birthDate,
          termsAccepted,
          healthDataAccepted,
        })
      : await registerByInvitationAction({
          token,
          fullName,
          email,
          password,
          birthDate,
          termsAccepted,
          healthDataAccepted,
        });

    setLoading(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }

    router.push(result.data?.redirectTo ?? '/hoje');
    router.refresh();
  }

  return (
    <section className="rounded-[var(--radius-lg)] border border-border bg-surface p-6">
      {!authenticatedUser ? (
        <>
          <GoogleAuthButton
            next={`/convite/${token}`}
            disabled={loading}
            onError={(msg) => setError(msg)}
          />
          <EmailAuthDivider />
        </>
      ) : (
        <div className="mb-4 rounded-[var(--radius-md)] border border-border bg-background px-3 py-2 text-xs text-muted-foreground">
          Conectado como <strong className="text-foreground">{authenticatedUser.email ?? authenticatedUser.fullName}</strong>.
          Complete os dados abaixo para aceitar o convite.
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="inv-name" className="block text-sm font-medium">
            {messages.auth.fullNameLabel}
          </label>
          <input
            id="inv-name"
            type="text"
            required
            minLength={2}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
          />
        </div>

        {!authenticatedUser ? (
          <>
            <div>
              <label htmlFor="inv-email" className="block text-sm font-medium">
                {messages.auth.emailLabel}
              </label>
              <input
                id="inv-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="inv-password" className="block text-sm font-medium">
                {messages.auth.passwordLabel}
              </label>
              <input
                id="inv-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
              />
            </div>
          </>
        ) : null}

        <div>
          <label htmlFor="inv-birth" className="block text-sm font-medium">
            {messages.auth.birthDateLabel}
          </label>
          <input
            id="inv-birth"
            type="date"
            required
            value={birthDate}
            onChange={(e) => setBirthDate(e.target.value)}
            className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
          />
          <p className="mt-1 text-xs text-muted-foreground">{messages.auth.birthDateHint}</p>
        </div>

        <label className="flex items-start gap-2.5 text-sm">
          <input
            type="checkbox"
            required
            checked={termsAccepted}
            onChange={(e) => setTermsAccepted(e.target.checked)}
            className="mt-1 h-4 w-4"
          />
          <span>{messages.auth.termsLabel}</span>
        </label>

        <fieldset className="rounded-[var(--radius-md)] border border-primary/40 bg-background p-3">
          <legend className="px-1 text-xs font-semibold text-primary">
            {messages.auth.healthConsentTitle}
          </legend>
          <label className="flex items-start gap-2.5 text-sm">
            <input
              type="checkbox"
              checked={healthDataAccepted}
              onChange={(e) => setHealthDataAccepted(e.target.checked)}
              className="mt-1 h-4 w-4"
            />
            <span>{messages.auth.healthConsentLabel}</span>
          </label>
        </fieldset>

        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}

        <Button type="submit" disabled={loading} className="w-full">
          {loading ? messages.auth.submitting : messages.auth.registerButton}
        </Button>
      </form>
    </section>
  );
}
