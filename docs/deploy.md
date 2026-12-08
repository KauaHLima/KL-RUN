# Deploy, Migração, Backups e Rollback — Cadência

## 1. Projetos Supabase separados
Manter **3 projetos distintos** no Supabase (nunca compartilhar banco):
- **Desenvolvimento (`dev`)**: uso diário + `supabase/seed.sql` fictício + `test:rls`.
- **Preview / Teste (`staging`)**: previews de PR e execução manual do Playwright E2E no CI.
- **Produção (`prod`)**: dados reais da assessoria do beta fechado (sem `seed.sql`).

## 2. Variáveis por ambiente
| Variável | Dev | Preview | Produção |
|---|---|---|---|
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` | URL de preview | `https://<seu-dominio>` |
| `MINORS_ENABLED` | `false` | `false` | **`false` (obrigatório no MVP)** |
| `NEXT_PUBLIC_SUPABASE_URL` | Projeto `dev` | Projeto `staging` | Projeto `prod` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Chave `dev` | Chave `staging` | Chave `prod` |
| `SUPABASE_SERVICE_ROLE_KEY` | Só servidor (`dev`) | Só servidor (`staging`) | Só servidor (`prod`) |
| `NEXT_PUBLIC_MAP_TILES_URL` | Opcional (OSM em dev) | Provedor pago/chave | Provedor pago/chave (nunca OSM público) |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT` | Chave dev | Chave staging | Chave própria de prod |
| `NEXT_PUBLIC_SENTRY_DSN` / `SENTRY_DSN` | Opcional | Projeto Sentry | Projeto Sentry prod |
| `SUPER_ADMIN_EMAILS` | Seu e-mail dev | E-mail de teste | Apenas seu e-mail de operação |

## 3. Domínio e Auth Redirects (Supabase Dashboard -> Auth -> URL Configuration)
- **Site URL:** `https://<seu-dominio>`
- **Redirect URLs permitidas:**
  - `https://<seu-dominio>/auth/callback`
  - `https://<seu-dominio>/login`
  - `https://<seu-dominio>/recuperar-senha`

## 4. Ordem das migrations (aplicação em produção — SOMENTE com confirmação)
Ordem versionada em `supabase/migrations/`:
1. `202612070001_mvp_schema.sql`
2. `202612070002_rls_core.sql`
3. `202612070003_rls_training_and_rpcs.sql`
4. `202612070004_storage_and_feedback_read.sql`
5. `202612070005_records_and_notifications.sql`
6. `202612070006_rls_hardening_and_rate_limit.sql`

Comandos para aplicar em produção (rodar manualmente após revisão):
```powershell
npx supabase login
npx supabase link --project-ref <PROD_PROJECT_REF>
npx supabase db push --remote --dry-run
# Conferir o diff acima; só então aplicar:
npx supabase db push --remote
```
Após aplicar, rodar o **Security Advisor** no Dashboard do Supabase e confirmar **0 tabelas sem RLS**.

## 5. Política de Backups e Teste de Restauração
- **Plano Pro ou superior:** confirmar no Dashboard (`Database -> Backups`) que backups diários automáticos estão ativos (e avaliar PITR quando houver escala).
- **Plano Free (sem backup automático):** agendar rotina diária externa (GitHub Actions cron ou máquina segura) executando `pg_dump --format=custom` via connection string em segredo de ambiente, criptografando o artefato (ex.: `age`/`gpg`) e armazenando em bucket privado com retenção de 30 dias.
- **Teste obrigatório pré-beta:** restaurar um backup real em um **projeto Supabase separado** (nunca em prod), validar contagem de linhas, RLS e login antes de abrir para a assessoria piloto.

## 6. Plano de Rollback
1. **Aplicação (Next.js):** reverter imediatamente para o deployment anterior estável no provedor (Vercel/host) ou `git revert <commit>` via PR.
2. **Banco de dados:** **nunca** rodar `DROP`, `TRUNCATE` ou reset em produção.
   - Se a migration causou regressão de política/função: aplicar nova migration compensatória corrigindo a política/função.
   - Em falha estrutural crítica: colocar a aplicação em manutenção e restaurar o snapshot/backup imediatamente anterior em produção após validação.
