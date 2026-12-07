-- Bloco 2: Funções auxiliares de RLS, políticas de todas as 18 tabelas e RPCs auditadas

create or replace function public.is_coach_of(p_org_id uuid, p_athlete_id uuid)
returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.coach_athletes ca
    join public.memberships m on m.org_id = ca.org_id and m.user_id = ca.coach_id
    where ca.org_id = p_org_id
      and ca.athlete_id = p_athlete_id
      and ca.coach_id = auth.uid()
      and ca.ended_at is null
      and m.status = 'active'
  );
$$;

create or replace function public.is_org_owner(p_org_id uuid)
returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.memberships
    where org_id = p_org_id and user_id = auth.uid() and role = 'owner' and status = 'active'
  );
$$;

create or replace function public.is_org_staff(p_org_id uuid)
returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.memberships
    where org_id = p_org_id and user_id = auth.uid() and role in ('owner', 'coach') and status = 'active'
  );
$$;

create or replace function public.is_org_member(p_org_id uuid)
returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.memberships
    where org_id = p_org_id and user_id = auth.uid() and status = 'active'
  );
$$;

create or replace function public.org_can_write(p_org_id uuid)
returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.organizations
    where id = p_org_id and billing_status in ('trial', 'active', 'past_due')
  );
$$;

create or replace function public.has_active_health_consent(p_org_id uuid, p_athlete_id uuid)
returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.consents
    where org_id = p_org_id
      and user_id = p_athlete_id
      and purpose = 'health_data'
      and revoked_at is null
  );
$$;

-- Habilita RLS em todas as 18 tabelas do MVP
alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.memberships enable row level security;
alter table public.coach_athletes enable row level security;
alter table public.consents enable row level security;
alter table public.anamneses enable row level security;
alter table public.goals enable row level security;
alter table public.fitness_tests enable row level security;
alter table public.pace_zone_sets enable row level security;
alter table public.training_plans enable row level security;
alter table public.plan_weeks enable row level security;
alter table public.workouts enable row level security;
alter table public.activities enable row level security;
alter table public.workout_feedbacks enable row level security;
alter table public.coach_replies enable row level security;
alter table public.invitations enable row level security;
alter table public.webhook_events enable row level security;
alter table public.audit_logs enable row level security;

-- 1) organizations
create policy organizations_member_select on public.organizations for select to authenticated
  using (public.is_org_member(id));
create policy organizations_owner_update on public.organizations for update to authenticated
  using (public.is_org_owner(id) and public.org_can_write(id))
  with check (public.is_org_owner(id) and public.org_can_write(id));

-- 2) profiles
create policy profiles_self_select on public.profiles for select to authenticated
  using (id = auth.uid());
create policy profiles_self_insert on public.profiles for insert to authenticated
  with check (id = auth.uid());
create policy profiles_self_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_coach_athlete_select on public.profiles for select to authenticated
  using (exists (
    select 1 from public.coach_athletes ca
    where ca.athlete_id = profiles.id and public.is_coach_of(ca.org_id, ca.athlete_id)
  ));
create policy profiles_owner_org_select on public.profiles for select to authenticated
  using (exists (
    select 1 from public.memberships m
    where m.user_id = profiles.id and public.is_org_owner(m.org_id)
  ));

-- 3) memberships
create policy memberships_self_select on public.memberships for select to authenticated
  using (user_id = auth.uid());
create policy memberships_owner_select on public.memberships for select to authenticated
  using (public.is_org_owner(org_id));
create policy memberships_owner_insert on public.memberships for insert to authenticated
  with check (public.is_org_owner(org_id) and public.org_can_write(org_id));
create policy memberships_owner_update on public.memberships for update to authenticated
  using (public.is_org_owner(org_id) and public.org_can_write(org_id))
  with check (public.is_org_owner(org_id) and public.org_can_write(org_id));
create policy memberships_owner_delete on public.memberships for delete to authenticated
  using (public.is_org_owner(org_id) and public.org_can_write(org_id));

-- 4) coach_athletes
create policy coach_athletes_athlete_select on public.coach_athletes for select to authenticated
  using (athlete_id = auth.uid());
create policy coach_athletes_coach_select on public.coach_athletes for select to authenticated
  using (coach_id = auth.uid() and public.is_org_staff(org_id));
create policy coach_athletes_owner_select on public.coach_athletes for select to authenticated
  using (public.is_org_owner(org_id));
create policy coach_athletes_owner_insert on public.coach_athletes for insert to authenticated
  with check (public.is_org_owner(org_id) and public.org_can_write(org_id));
create policy coach_athletes_owner_update on public.coach_athletes for update to authenticated
  using (public.is_org_owner(org_id) and public.org_can_write(org_id))
  with check (public.is_org_owner(org_id) and public.org_can_write(org_id));

-- 5) consents
create policy consents_self_select on public.consents for select to authenticated
  using (user_id = auth.uid());
create policy consents_self_insert on public.consents for insert to authenticated
  with check (user_id = auth.uid() and public.is_org_member(org_id));
create policy consents_self_update on public.consents for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy consents_owner_select on public.consents for select to authenticated
  using (public.is_org_owner(org_id));

-- 6) anamneses (SEM política de SELECT direto — leitura exclusiva via RPC read_anamnesis)
create policy anamneses_athlete_insert on public.anamneses for insert to authenticated
  with check (athlete_id = auth.uid() and public.is_org_member(org_id));
