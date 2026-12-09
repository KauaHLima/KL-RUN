import Link from 'next/link';
import { redirect } from 'next/navigation';
import { KloopMark } from '@/components/brand/kloop-logo';
import { sanitizeInternalRedirect } from '@/lib/auth/routing';
import { getServerSession, resolveRoleHome } from '@/lib/auth/session';
import messages from '@/messages/pt-BR.json';
import { LoginForm } from '@/modules/auth/ui/login-form';

const ERROR_MESSAGES: Record<string, string> = {
  google_auth:
    'Não foi possível concluir o acesso com Google. Tente novamente ou entre com e-mail e senha.',
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const [session, params] = await Promise.all([getServerSession(), searchParams]);
  if (session) {
    redirect(resolveRoleHome(session.membership?.role ?? null));
  }

  const safeNext = sanitizeInternalRedirect(params.next);
  const initialError = params.error ? (ERROR_MESSAGES[params.error] ?? ERROR_MESSAGES.google_auth) : null;

  return (
    <main className="mx-auto max-w-md px-4 py-12">
      <div className="mb-6 flex flex-col gap-3">
        <Link href="/" prefetch={true} aria-label="KLOOP" className="w-fit">
          <KloopMark size={38} className="h-9 w-auto" />
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">
          {messages.pages.login.title}
        </h1>
        <p className="text-sm text-muted-foreground">
          Entre na sua conta de atleta ou treinador.
        </p>
      </div>
      <LoginForm nextPath={safeNext} initialError={initialError} />
    </main>
  );
}
