import Link from 'next/link';
import { KloopLogo } from '@/components/brand/kloop-logo';
import { getServerSession } from '@/lib/auth/session';
import messages from '@/messages/pt-BR.json';
import { InviteRegisterForm } from '@/modules/auth/ui/invite-register-form';

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const [{ token }, session] = await Promise.all([params, getServerSession()]);

  return (
    <main className="mx-auto max-w-md px-4 py-12">
      <div className="mb-6 flex flex-col gap-3">
        <Link href="/" prefetch={true} className="w-fit">
          <KloopLogo size="md" />
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">
          {messages.pages.invite.title}
        </h1>
      </div>
      <InviteRegisterForm
        token={token}
        authenticatedUser={
          session
            ? { fullName: session.profile.fullName, email: session.user.email }
            : null
        }
      />
    </main>
  );
}
