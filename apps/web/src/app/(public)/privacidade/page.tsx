export default function PrivacyPage() {
  return (
    <main id="main-content" className="mx-auto max-w-2xl space-y-5 px-4 py-10 text-sm">
      <p className="inline-block rounded bg-destructive px-2.5 py-1 text-xs font-bold text-white">
        TEXTO PROVISÓRIO — REVISAR COM ADVOGADO
      </p>
      <h1 className="text-2xl font-bold">Política de Privacidade — Cadência</h1>
      <section className="space-y-2">
        <h2 className="text-base font-semibold">1. Dados coletados e saúde (LGPD art. 11)</h2>
        <p>
          Coletamos dados de conta, treinos, atividades e, mediante consentimento destacado e separado, anamnese e feedbacks. Toda leitura de anamnese é registrada em auditoria e você pode revogar o acesso do treinador a qualquer momento.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-base font-semibold">2. Privacidade de rotas GPS</h2>
        <p>
          Arquivos FIT/GPX ficam em armazenamento privado e o início e o fim de cada rota são cortados no servidor conforme seu raio de privacidade antes de salvar.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-base font-semibold">3. Seus direitos (RF-24)</h2>
        <p>
          No seu perfil você pode exportar seus dados em JSON ou excluir sua conta definitivamente. Na exclusão, seus dados pessoais e arquivos são apagados e os registros de auditoria são anonimizados.
        </p>
      </section>
    </main>
  );
}
