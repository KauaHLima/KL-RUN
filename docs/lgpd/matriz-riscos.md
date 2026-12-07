# Matriz de Riscos LGPD e Segurança — REVISAR COM ADVOGADO

| Risco | Impacto | Mitigação aplicada |
|---|---|---|
| Vazamento de dados entre assessorias (IDOR) | Crítico | RLS em 100% das tabelas + filtros `org_id` no servidor + testes automatizados |
| Exposição da residência do atleta via GPS | Alto | Bucket privado, URL assinada curta (120s) e corte `privacy_radius_m` no backend |
| Acesso indevido à anamnese sem consentimento | Crítico | `REVOKE SELECT`, leitura exclusiva via RPC `read_anamnesis` com `audit_logs` |
| Cadastro indevido de menores de 18 anos | Alto | `MINORS_ENABLED=false` bloqueando no domínio e servidor pela data de nascimento |
| Vazamento de dados de saúde em logs/Sentry/cache offline | Alto | Scrubber no logger e Sentry; `offline-cache.ts` bloqueia saúde/anamnese/feedback |
| Abuso em login/convites | Médio | Rate limiting por janela deslizante no Postgres (`check_rate_limit`) |
