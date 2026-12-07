import messages from '@/messages/pt-BR.json';
import { LoginForm } from '@/modules/auth/ui/login-form';

export default function LoginPage() {
  return (
    <main className="mx-auto max-w-md px-4 py-12">
      <h1 className="mb-6 text-2xl font-bold tracking-tight">
        {messages.pages.login.title}
      </h1>
      <LoginForm />
    </main>
  );
}
