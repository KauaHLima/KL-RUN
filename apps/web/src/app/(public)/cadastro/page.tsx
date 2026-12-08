import Link from 'next/link';
import { redirect } from 'next/navigation';
import { KloopMark } from '@/components/brand/kloop-logo';
import { getServerSession, resolveRoleHome } from '@/lib/auth/session';
import { OwnerSignupForm } from '@/modules/auth/ui/owner-signup-form';

export default async function SignupPage() {
  const session = await getServerSession();
  if (session) {
    redirect(resolveRoleHome(session.membership?.role ?? null));
  }

  return (
    <main id="main-content" className="mx-auto max-w-md px-4 py-10">
      <div className="mb-6 flex flex-col gap-2.5">
        <Link href="/" prefetch={true} aria-label="KLOOP" className="w-fit">
          <KloopMark size={38} className="h-9 w-auto" />
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">Criar conta no KLOOP</h1>
        <p className="text-sm text-muted-foreground">
          Cadastre sua assessoria como dono da assessoria e convide treinadores e atletas em seguida.
        </p>
      </div>
      <OwnerSignupForm />
    </main>
  );
}
