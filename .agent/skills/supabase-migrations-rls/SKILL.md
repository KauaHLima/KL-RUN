---
name: supabase-migrations-rls
description: Use ao criar ou alterar tabelas, migrations, índices, constraints, políticas RLS ou funções SQL no Supabase.
---

# Supabase Migrations e RLS

## Regras obrigatórias
- **Versionamento:** toda mudança de schema entra em `supabase/migrations/<timestamp>_<slug>.sql`, idempotente ou reversível (documentar rollback no topo quando houver alteração destrutiva aprovada).
- **Multi-tenant:** toda tabela de dados de negócio tem `org_id uuid not null references organizations(id)` e índice composto `(org_id, ...)`.
- **RLS imediato:** ativar `alter table ... enable row level security;` na mesma migration que cria a tabela. Tabela sem RLS é bug bloqueante.
- **Políticas granulares:** criar políticas separadas por operação (`select`, `insert`, `update`, `delete`) e por papel (`owner`, `coach`, `athlete`), usando `using` e `with check` explícitos. Negar por padrão.
- **Funções seguras:** toda função `security definer` deve fixar `set search_path = public, pg_temp` e validar `auth.uid()` e vínculo/papel antes de operar.
- **Tipos e tempo:** usar `timestamptz` em UTC; inteiros para distância (`m`), tempo (`s`), ritmo (`s/km`) e valores monetários (centavos). Nunca `float` para tempo ou dinheiro.
- **Índices:** indexar toda FK e colunas usadas em filtros RLS (`org_id`, `athlete_id`, `user_id`, `scheduled_date`).
- **Invariantes no banco:** usar `unique`, `check` e `exclude using gist` (com extensão `btree_gist`) para impedir sobreposição de períodos ou conflitos de agenda/vigência.
- **Append-only:** `pace_zone_sets` nunca recebe `update` nem `delete` (sem política de `update`/`delete` e trigger ou revogação de privilégio).
- **Dados de saúde:** anamnese não possui política `select` direta ao cliente; leitura ocorre somente via RPC `security definer` que valida consentimento ativo (`health_data`) e grava em `audit_logs` na mesma transação.

## Como testar políticas por papel
1. Abrir transação de teste (`begin; ... rollback;`) no Supabase de dev.
2. Simular o usuário com `set local role authenticated;` e `select set_config('request.jwt.claims', '{"sub":"<user_uuid>"}', true);`.
3. Validar 4 cenários: próprio `org_id` permitido, papel sem permissão negado, outro `org_id` invisível (`0 rows` / erro), `anon` negado.

## Checklist de revisão de RLS
- [ ] `enable row level security` presente na mesma migration da tabela.
- [ ] `org_id` obrigatório e filtrado em todas as políticas multi-tenant.
- [ ] Políticas separadas por operação (`select`/`insert`/`update`/`delete`) e papel.
- [ ] Toda `security definer` tem `set search_path = public, pg_temp`.
- [ ] Índices criados em FKs e colunas de filtro RLS.
- [ ] `pace_zone_sets` sem `update`/`delete`; anamnese sem `select` direto.
- [ ] Sem `DROP`/`TRUNCATE`/`DELETE` sem `WHERE` não confirmado.

## Exemplo curto
```sql
create extension if not exists btree_gist;

create table public.training_blocks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id),
  athlete_id uuid not null references public.profiles(id),
  period daterange not null,
  created_at timestamptz not null default now(),
  exclude using gist (org_id with =, athlete_id with =, period with &&)
);

create index training_blocks_org_athlete_idx
  on public.training_blocks (org_id, athlete_id);

alter table public.training_blocks enable row level security;

create policy "coach_select_org_blocks" on public.training_blocks
  for select to authenticated
  using (public.is_org_staff(org_id));
```
