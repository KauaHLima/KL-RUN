# Plano de Resposta a Incidentes de Segurança (1 Página) — REVISAR COM ADVOGADO

## 1. Severidade e SLA inicial
- **P0 (Crítico):** vazamento de dados de saúde/anamnese, falha de RLS cross-tenant, exposição de `service_role` ou invasão de conta. **Ação imediata (< 1 h).**
- **P1 (Alto):** indisponibilidade prolongada, corrupção de ingestão ou abuso de rate limit. **Ação < 4 h.**

## 2. Contenção imediata (primeiros 30 min)
1. Isolar o vetor: revogar chaves comprometidas (`SUPABASE_SERVICE_ROLE_KEY`, VAPID, Sentry), encerrar sessões afetadas no Supabase Auth e reverter deploy se necessário.
2. Preservar evidências: exportar `audit_logs` e logs estruturados (`requestId`) do intervalo afetado sem expor PII em canais abertos.
3. Bloquear escrita temporariamente se houver risco de corrupção (`billing_status = 'read_only'` ou modo manutenção).

## 3. Investigação e correção
4. Identificar causa raiz, escopo exato de titulares e categorias de dados impactados (especialmente dados sensíveis — art. 11 LGPD).
5. Corrigir com teste de regressão (RLS ou unitário) e validar antes de reabrir o acesso.

## 4. Comunicação (LGPD art. 48)
6. Se houver risco ou dano relevante aos titulares: notificar a **assessoria controladora**, os **titulares afetados** e a **ANPD** dentro do prazo legal (resolução CD/ANPD nº 15/2024: 3 dias úteis), informando natureza dos dados, medidas adotadas e orientações de proteção.
7. Publicar pós-mortem interno em até 5 dias úteis com ações preventivas e dono.
