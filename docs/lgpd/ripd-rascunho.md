# Rascunho de RIPD (Relatório de Impacto à Proteção de Dados) — REVISAR COM ADVOGADO

1. **Escopo:** Plataforma SaaS multi-assessoria **Cadência** para prescrição de treinos de corrida e acompanhamento de atletas adultos (menores de 18 anos bloqueados no MVP).
2. **Dados sensíveis (art. 11):** Anamnese de saúde, histórico de lesões e relatos de sensação/esforço pós-treino.
3. **Necessidade e proporcionalidade:** Coleta mínima necessária para individualizar carga de treino e reduzir risco de lesão; consentimento `health_data` destacado e revogável a qualquer momento (RN-05).
4. **Medidas técnicas:** Criptografia em trânsito (HTTPS/HSTS), isolamento multi-tenant via RLS, auditoria transacional em toda leitura de anamnese, corte de início/fim de rotas GPS no backend, buckets privados com URLs assinadas curtas e sanitização de PII em logs/Sentry.
5. **Efeito da exclusão de conta sobre a assessoria:** Ao excluir a conta, todos os dados pessoais do atleta (`profiles`, `anamneses`, `activities`, `workout_feedbacks`, `goals`, arquivos no Storage) são apagados em cascata; `audit_logs` têm `actor_id` anonimizado (`null`). Modelos de planilha (`is_template`) e dados da assessoria permanecem íntegros sem identificação do ex-atleta.
