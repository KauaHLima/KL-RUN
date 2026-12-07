# Auditoria de RLS — Cadência (22 tabelas)

Escopo: todas as 18 tabelas MVP (`0001`), 3 tabelas do Bloco 7 (`0005`) e `rate_limits` (`0006`).
Status geral: **100% das tabelas com `ENABLE ROW LEVEL SECURITY`**. `pace_zone_sets` append-only (`REVOKE UPDATE, DELETE`); `anamneses` sem `SELECT` direto (`REVOKE SELECT`, leitura exclusiva via `read_anamnesis` com `audit_logs`).

## Achados

### Bloqueante (corrigidos em `202612070006_rls_hardening_and_rate_limit.sql`)
1. **`workouts_athlete_update` excessivamente ampla:** permitia ao atleta alterar `structure`, `pace_zone_set_id` ou `org_id` em vez de apenas `status`. **Correção:** trigger `trg_guard_athlete_workout_update` bloqueando alteração de campos imutáveis pelo atleta.
2. **`activities` sem `UPDATE`/`DELETE` para o atleta:** impedia vínculo `workout_id` e exclusão de atividade própria (recálculo de PRs). **Correção:** políticas `activities_athlete_update` e `activities_athlete_delete` restritas a `athlete_id = auth.uid()`.
3. **`push_subscriptions` sem `UPDATE` para `upsert`:** reenvio de assinatura falharia sob RLS. **Correção:** política `push_subscriptions_self_update` restrita a `user_id = auth.uid()`.

### Importante (corrigido em `202612070006`)
4. **`notifications_staff_insert` sem validar vínculo do destinatário à `org_id`:** staff poderia inserir notificação para usuário de outra assessoria. **Correção:** checagem `exists (select 1 from memberships ...)` na mesma `org_id`.

### Sugestão
5. Monitorar crescimento de `rate_limits` e migrar para Redis/Upstash apenas quando o volume de requisições públicas justificar infraestrutura adicional.
