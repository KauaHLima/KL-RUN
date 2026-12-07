import Link from 'next/link';
import messages from '@/messages/pt-BR.json';

export default function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg items-center px-4">
      <section className="w-full rounded-[var(--radius-lg)] border border-border bg-surface p-6">
        <p className="tabular-nums text-xs font-bold uppercase tracking-widest text-muted-foreground">
          {messages.common.notFoundCode}
        </p>
        <h1 className="mt-2 text-2xl font-bold">{messages.common.notFoundTitle}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {messages.common.notFoundDescription}
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex h-10 items-center rounded-[var(--radius-md)] bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
        >
          {messages.common.backHome}
        </Link>
      </section>
    </main>
  );
}
