export default function MinorsTermsPage() {
  return (
    <main id="main-content" className="mx-auto max-w-2xl space-y-5 px-4 py-10 text-sm">
      <p className="inline-block rounded bg-destructive px-2.5 py-1 text-xs font-bold text-white">
        TEXTO PROVISÓRIO — REVISAR COM ADVOGADO (ECA DIGITAL + LGPD)
      </p>
      <h1 className="text-2xl font-bold">Guia Simples para Adolescentes e Responsáveis</h1>
      <section className="space-y-2">
        <h2 className="text-base font-semibold">Para você (atleta menor de 18 anos)</h2>
        <p>
          Aqui você só vê seus treinos de corrida e conversa com seu treinador e seu responsável. Não existem mensagens privadas entre atletas, nem rankings públicos, nem anúncios ou notificações depois das 21h.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-base font-semibold">Para o responsável legal</h2>
        <p>
          Nenhum dado do menor é coletado antes da verificação presencial/documental pela assessoria e da sua autorização expressa. No Painel do Responsável (`/responsavel`), você acompanha treinos e feedbacks, controla privacidade, revoga o consentimento de saúde ou exclui a conta a qualquer momento.
        </p>
      </section>
    </main>
  );
}
