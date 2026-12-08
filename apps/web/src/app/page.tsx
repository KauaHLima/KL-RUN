import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { KloopLogo } from '@/components/brand/kloop-logo';
import { ThemeToggle } from '@/components/theme-toggle';
import { getServerSession, resolveRoleHome } from '@/lib/auth/session';

const PILLARS = [
  {
    index: '01',
    title: 'Planilhas estruturadas em segundos',
    description:
      'Monte aquecimento, tiros, fartlek e tempo run em cascata com cálculo automático de distância, tempo e repetições.',
  },
  {
    index: '02',
    title: 'Ritmo alvo e zonas Z1–Z5',
    description:
      'Defina metas por ritmo em min/km ou zonas individuais do atleta, preservando o histórico exato de cada ciclo.',
  },
  {
    index: '03',
    title: 'Acompanhamento real da equipe',
    description:
      'Visualize adesão semanal, responda feedbacks pós-treino e convide novos corredores com link direto pelo WhatsApp.',
  },
] as const;

export default async function HomePage() {
  const session = await getServerSession();
  if (session) {
    redirect(resolveRoleHome(session.membership?.role ?? null));
  }

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border/60 bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" prefetch={true} className="inline-flex items-center">
            <KloopLogo size="md" />
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle />
            <Link
              href="/login"
              prefetch={true}
              className="inline-flex h-9 items-center justify-center rounded-[var(--radius-md)] border border-border px-3.5 text-xs font-semibold text-foreground transition-colors hover:bg-surface-muted"
            >
              Entrar
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero editorial com fotografia de largada e camadas de degradê suaves */}
        <section className="relative isolate flex min-h-[76vh] items-center overflow-hidden bg-[#090c10] text-white">
          <Image
            src="/images/hero-start.jpg"
            alt="Corredores na largada de uma prova de rua ao amanhecer"
            fill
            priority
            sizes="100vw"
            className="object-cover object-[68%_center] opacity-85"
          />
          {/* Degradê direcional esquerdo para leitura nítida da manchete e CTAs */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#090c10] via-[#090c10]/78 to-[#090c10]/15"
          />
          {/* Vinheta superior discreta */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-[#090c10]/60 via-transparent to-transparent"
          />
          {/* Transição inferior suave para o fundo do tema ativo */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-background via-background/45 to-transparent"
          />

          <div className="relative z-10 mx-auto w-full max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
            <div className="max-w-xl">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/75">
                Plataforma para assessorias de corrida
              </p>
              <h1 className="mt-4 font-display text-4xl font-bold leading-[1.06] tracking-tight text-white sm:text-5xl lg:text-6xl">
                Planilhas precisas. Ritmo real. Equipe conectada.
              </h1>
              <p className="mt-5 max-w-lg text-base leading-relaxed text-white/80 sm:text-lg">
                Prescreva treinos estruturados, acompanhe a aderência dos atletas e centralize
                feedbacks em um painel feito para treinadores de corrida.
              </p>

              <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link
                  href="/cadastro"
                  prefetch={true}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-[var(--radius-md)] bg-accent px-6 text-sm font-bold text-accent-foreground shadow-sm transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <span>Começar agora</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/login"
                  prefetch={true}
                  className="inline-flex h-12 items-center justify-center rounded-[var(--radius-md)] border border-white/25 bg-white/10 px-6 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
                >
                  Já tenho conta
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Pilares operacionais da plataforma */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Do planejamento ao pós-treino
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight sm:text-3xl">
              Tudo o que sua assessoria precisa, sem ruído.
            </h2>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {PILLARS.map((pillar) => (
              <article
                key={pillar.index}
                className="flex flex-col justify-between rounded-[var(--radius-lg)] border border-border/80 bg-surface p-6"
              >
                <div>
                  <span className="font-display text-xs font-bold tabular-nums text-primary">
                    {pillar.index}
                  </span>
                  <h3 className="mt-3 font-display text-lg font-bold tracking-tight text-foreground">
                    {pillar.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {pillar.description}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-border/70 bg-surface/60">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs text-muted-foreground sm:px-6">
          <KloopLogo size="sm" />
          <div className="flex items-center gap-4">
            <Link href="/termos" prefetch={true} className="hover:text-foreground hover:underline">
              Termos de Uso
            </Link>
            <Link
              href="/privacidade"
              prefetch={true}
              className="hover:text-foreground hover:underline"
            >
              Privacidade
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
