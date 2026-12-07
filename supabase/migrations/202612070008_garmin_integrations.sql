-- Bloco 11: Integração Garmin Connect (tabela integrations com tokens criptografados + garmin_workout_id)
-- Aplicar somente no projeto Supabase de desenvolvimento após confirmação.

create table if not exists public.integrations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  athlete_id uuid not null references public.profiles(id) on delete cascade,
  provider text not null check (provider in ('garmin', 'strava')),
  external_user_id text not null,
  tokens_encrypted bytea not null,
  status text not null default 'active' check (status in ('active', 'revoked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, external_user_id),
  unique (athlete_id, provider)
);

create index if not exists integrations_athlete_provider_idx
  on public.integrations (athlete_id, provider);

alter table public.workouts
  add column if not exists garmin_workout_id text;

alter table public.integrations enable row level security;

-- Tokens NUNCA expostos em SELECT direto pelo cliente (somente service_role no servidor lê bytea)
revoke select (tokens_encrypted) on public.integrations from authenticated, anon;

-- Atleta só enxerga e remove o próprio vínculo de integração (nunca vê nem altera o de outro atleta)
create policy integrations_athlete_select on public.integrations for select to authenticated
  using (athlete_id = auth.uid());

create policy integrations_athlete_delete on public.integrations for delete to authenticated
  using (athlete_id = auth.uid());
