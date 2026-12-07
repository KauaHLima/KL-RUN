# Checklist de LGPD Pré-Beta — REVISAR COM ADVOGADO

- [ ] Contrato de **Controlador (Assessoria)** e **Operador (Cadência)** assinado com a assessoria piloto.
- [ ] Páginas `/termos` e `/privacidade` revisadas por advogado e marca `REVISAR COM ADVOGADO` removida antes do lançamento público.
- [ ] `MINORS_ENABLED=false` confirmado nas variáveis de produção e testado (nenhum menor de 18 anos consegue criar conta).
- [ ] Consentimento de `terms` separado do consentimento destacado `health_data` (art. 11 LGPD) validado no fluxo de convite.
- [ ] Leitura de anamnese pelo treinador confirmada exclusivamente via RPC `read_anamnesis` com registro em `audit_logs`.
- [ ] Teste real de **revogação de consentimento** (`RN-05`): treinador perde acesso imediatamente à anamnese e feedbacks.
- [ ] Teste real de **exportação JSON** e **exclusão de conta** (`RF-24`) em conta fictícia de staging.
- [ ] Buckets `activity-files` e `feedback-photos` confirmados como **privados** e corte `privacy_radius_m` validado em rota real de teste.
- [ ] Zero PII em logs estruturados e no Sentry (`sendDefaultPii: false` + scrubber ativo).
