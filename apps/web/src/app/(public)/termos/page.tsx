export default function TermsPage() {
  return (
    <main id="main-content" className="mx-auto max-w-2xl space-y-5 px-4 py-10 text-sm">
      <p className="inline-block rounded bg-destructive px-2.5 py-1 text-xs font-bold text-white">
        TEXTO PROVISÓRIO — REVISAR COM ADVOGADO
      </p>
      <h1 className="text-2xl font-bold">Termos de Uso — KLOOP</h1>
      <p className="text-muted-foreground">
        O KLOOP é uma plataforma para assessorias de corrida montarem planilhas e acompanharem atletas adultos (cadastro disponível para maiores de 18 anos).
      </p>
      <section className="space-y-2">
        <h2 className="text-base font-semibold">1. Quem pode usar</h2>
        <p>O cadastro é restrito a maiores de 18 anos nesta fase inicial. A assessoria é responsável pela prescrição esportiva.</p>
      </section>
      <section className="space-y-2">
        <h2 className="text-base font-semibold">2. Responsabilidades</h2>
        <p>O KLOOP não substitui avaliação médica. Em caso de inadimplência da assessoria, o atleta mantém leitura e exportação dos próprios dados.</p>
      </section>
    </main>
  );
}
