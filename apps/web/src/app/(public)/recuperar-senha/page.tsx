import messages from '@/messages/pt-BR.json';
import { ResetPasswordForm } from '@/modules/auth/ui/reset-password-form';

export default function ResetPasswordPage() {
  return (
    <main className="mx-auto max-w-md px-4 py-12">
      <h1 className="mb-6 text-2xl font-bold tracking-tight">
        {messages.auth.resetTitle}
      </h1>
      <ResetPasswordForm />
    </main>
  );
}
