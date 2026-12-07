'use client';

import * as React from 'react';
import Link from 'next/link';
import messages from '@/messages/pt-BR.json';
import { Button } from '@/components/ui/button';
import { requestPasswordResetAction } from '@/modules/auth/actions';

export function ResetPasswordForm() {
  const [email, setEmail] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ type: 'ok' | 'error'; text: string } | null>(
    null,
  );

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setFeedback(null);
    const result = await requestPasswordResetAction({ email });
    setLoading(false);

    if (!result.ok) {
      setFeedback({ type: 'error', text: result.message });
      return;
    }
    setFeedback({ type: 'ok', text: result.message ?? '' });
  }

  return (
    <section className="rounded-[var(--radius-lg)] border border-border bg-surface p-6">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="reset-email" className="block text-sm font-medium">
            {messages.auth.emailLabel}
          </label>
          <input
            id="reset-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
          />
        </div>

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
          {loading ? messages.auth.submitting : messages.auth.resetButton}
        </Button>
      </form>

      <div className="mt-4 text-center">
        <Link
          href="/login"
          className="text-xs font-medium text-muted-foreground underline hover:text-foreground"
        >
          {messages.auth.backToLogin}
        </Link>
      </div>
    </section>
  );
}
