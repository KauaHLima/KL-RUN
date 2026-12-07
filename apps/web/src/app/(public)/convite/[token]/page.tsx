import messages from '@/messages/pt-BR.json';
import { InviteRegisterForm } from '@/modules/auth/ui/invite-register-form';

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  return (
    <main className="mx-auto max-w-md px-4 py-12">
      <h1 className="mb-6 text-2xl font-bold tracking-tight">
        {messages.pages.invite.title}
      </h1>
      <InviteRegisterForm token={token} />
    </main>
  );
}
