'use client';

import * as React from 'react';
import { sanitizeInternalRedirect } from '@/lib/auth/routing';
import { createSupabaseBrowserClient } from '@/lib/supabase/browser';

function GoogleIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.615 24 12.255 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.64 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export function GoogleAuthButton({
  next,
  disabled,
  onError,
}: {
  next?: string | null;
  disabled?: boolean;
  onError?: (message: string) => void;
}) {
  const [loading, setLoading] = React.useState(false);

  async function handleGoogle() {
    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const callbackUrl = new URL('/auth/callback', window.location.origin);
      const safeNext = sanitizeInternalRedirect(next);
      if (safeNext) {
        callbackUrl.searchParams.set('next', safeNext);
      }

      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: callbackUrl.toString(),
        },
      });
      if (error) {
        setLoading(false);
        const msg = (error.message ?? '').toLowerCase();
        if (msg.includes('provider is not enabled')) {
          onError?.('O login com Google ainda não está ativado no Supabase Auth.');
        } else {
          onError?.('Não foi possível iniciar o acesso com Google. Tente novamente ou entre por e-mail.');
        }
      }
    } catch {
      setLoading(false);
      onError?.('Não foi possível conectar ao serviço de autenticação. Tente novamente.');
    }
  }

  return (
    <button
      type="button"
      disabled={disabled || loading}
      onClick={handleGoogle}
      className="inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-[var(--radius-md)] border border-border bg-background px-4 text-sm font-semibold text-foreground shadow-xs transition-colors hover:bg-surface-muted disabled:opacity-50"
    >
      <GoogleIcon />
      <span>{loading ? 'Redirecionando para o Google...' : 'Continuar com Google'}</span>
    </button>
  );
}

export function EmailAuthDivider() {
  return (
    <div className="relative my-5 flex items-center">
      <div className="flex-1 border-t border-border" />
      <span className="px-3 text-xs text-muted-foreground">ou continuar com e-mail</span>
      <div className="flex-1 border-t border-border" />
    </div>
  );
}
