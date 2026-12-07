'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import messages from '@/messages/pt-BR.json';
import { Button } from '@/components/ui/button';
import { registerByInvitationAction } from '@/modules/auth/actions';

export function InviteRegisterForm({ token }: { token: string }) {
  const router = useRouter();
  const [fullName, setFullName] = React.useState('');
  const [email, setEmail] = React.useState('');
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

    const result = await registerByInvitationAction({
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

    router.push('/hoje');
    router.refresh();
  }

  return (
    <section className="rounded-[var(--radius-lg)] border border-border bg-surface p-6">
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
