---
description: Audita segurança do projeto (RLS, rotas públicas, rate limit, Zod, logs sem PII e npm audit) e propõe correções.
---

# /seguranca

1. **RLS e banco:** Verificar em `supabase/migrations/` se toda tabela possui `enable row level security`, políticas explícitas por operação/papel, `org_id`, `pace_zone_sets` append-only e anamnese restrita a RPC com `audit_logs`.
2. **Rotas públicas e rate limiting:** Listar rotas públicas, convites e webhooks; confirmar rate limiting, verificação de assinatura, idempotência e armazenamento de token de convite apenas como hash.
3. **Validação e autorização:** Conferir Zod em toda entrada externa (rotas, Server Actions, formulários), checagem de papel/tenant no servidor (anti-IDOR) e bloqueio de menores (`MINORS_ENABLED=false`).
4. **Logs e segredos:** Buscar por `console.log`, chaves/tokens hardcoded, uso indevido de `service_role` no cliente e qualquer log com dados pessoais, anamnese, saúde ou coordenadas GPS.
5. **Dependências:** Rodar `npm audit --omit=dev` (limitando saída) ou informar o comando caso o ambiente bloqueie rede.
6. **Relatório:** Entregar achados ordenados por severidade (Crítico, Alto, Médio, Baixo) com arquivo/linhas e correção objetiva proposta para cada item.
