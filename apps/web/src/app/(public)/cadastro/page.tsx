import { OwnerSignupForm } from '@/modules/auth/ui/owner-signup-form';

export default function SignupPage() {
  return (
    <main id="main-content" className="mx-auto max-w-md px-4 py-10">
      <h1 className="mb-2 text-2xl font-bold tracking-tight">Criar conta no Cadência</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Cadastre sua assessoria como responsável (owner) e convide treinadores e atletas em seguida.
      </p>
      <OwnerSignupForm />
    </main>
  );
}
