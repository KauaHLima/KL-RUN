import Link from 'next/link';
import messages from '@/messages/pt-BR.json';
import { ThemeToggle } from '@/components/theme-toggle';

const zones = [
  { id: 'Z1', color: 'bg-zone-1', pace: '05:45/km' },
  { id: 'Z2', color: 'bg-zone-2', pace: '05:10/km' },
  { id: 'Z3', color: 'bg-zone-3', pace: '04:40/km' },
  { id: 'Z4', color: 'bg-zone-4', pace: '04:15/km' },
  { id: 'Z5', color: 'bg-zone-5', pace: '03:55/km' },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="mx-auto flex max-w-4xl items-center justify-between border-b border-border px-4 py-4">
        <span className="font-display text-lg font-bold tracking-tight">
          {messages.brand.name}
        </span>
        <div className="flex items-center gap-2">
          <Link
            href="/cadastro"
            className="rounded-[var(--radius-md)] bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            Criar conta
          </Link>
          <Link
            href="/login"
            className="rounded-[var(--radius-md)] px-3 py-2 text-sm font-medium text-foreground hover:bg-surface-muted"
          >
            {messages.home.loginCta}
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-12">
        <p className="inline-block rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground">
          {messages.home.eyebrow}
        </p>
        <h1 className="mt-4 max-w-2xl text-3xl font-bold leading-tight sm:text-4xl">
          {messages.home.title}
        </h1>
        <p className="mt-3 max-w-xl text-base text-muted-foreground">
          {messages.home.description}
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/hoje"
            className="inline-flex h-11 items-center rounded-[var(--radius-md)] bg-primary px-5 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            {messages.home.athleteCta}
          </Link>
          <Link
            href="/atletas"
            className="inline-flex h-11 items-center rounded-[var(--radius-md)] border border-border bg-surface px-5 text-sm font-semibold text-foreground hover:bg-surface-muted"
          >
            {messages.home.coachCta}
          </Link>
        </div>

        <section
          aria-label={messages.home.zonesLabel}
          className="mt-12 rounded-[var(--radius-lg)] border border-border bg-surface p-5"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {messages.home.zonesLabel}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {zones.map((zone) => (
              <div
                key={zone.id}
                className="rounded-[var(--radius-md)] border border-border p-3"
              >
                <div className="flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${zone.color}`} />
                  <span className="font-display text-sm font-bold">{zone.id}</span>
                </div>
                <p className="mt-1 tabular-nums text-xs text-muted-foreground">
                  {zone.pace}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
