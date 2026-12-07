-- Bloco 12: Fluxo completo de menores de idade (ECA Digital + LGPD, seção 9.3)
-- Aplicar somente no projeto Supabase de desenvolvimento após confirmação.
-- Manter MINORS_ENABLED=false em produção até validação final e revisão jurídica.

alter type public.org_role add value if not exists 'guardian';

alter table public.consents
  add column if not exists granted_by uuid references public.profiles(id);

create table if not exists public.guardianships (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  minor_id uuid not null references public.profiles(id) on delete cascade,
  guardian_id uuid not null references public.profiles(id) on delete cascade,
  relation text not null,
  verification_note text,
  verified_at timestamptz,
  verified_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  unique (minor_id, guardian_id),
  check (minor_id <> guardian_id)
);
create index if not exists guardianships_org_guardian_idx on public.guardianships (org_id, guardian_id);
create index if not exists guardianships_org_minor_idx on public.guardianships (org_id, minor_id);

create table if not exists public.minor_settings (
  minor_id uuid primary key references public.profiles(id) on delete cascade,
  org_id uuid not null references public.organizations(id) on delete cascade,
  profile_visibility text not null default 'private' check (profile_visibility in ('private', 'org_only')),
  stories_enabled boolean not null default false,
  coupons_enabled boolean not null default false,
  share_external boolean not null default false,
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);
create index if not exists minor_settings_org_idx on public.minor_settings (org_id);

create table if not exists public.content_reports (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id),
  target_type text not null,
  target_id uuid not null,
  reason text not null,
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references public.profiles(id)
);
create index if not exists content_reports_org_status_idx on public.content_reports (org_id, status, created_at desc);

-- Funções auxiliares (security definer, search_path fixo)
create or replace function public.is_guardian_of(p_org_id uuid, p_minor_id uuid)
returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.guardianships g
    join public.memberships m on m.org_id = g.org_id and m.user_id = g.guardian_id
    where g.org_id = p_org_id
      and g.minor_id = p_minor_id
      and g.guardian_id = auth.uid()
      and g.verified_at is not null
      and m.status = 'active'
  );
$$;

create or replace function public.is_minor_profile(p_user_id uuid)
returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.profiles
    where id = p_user_id
      and birth_date is not null
      and age(current_date, birth_date) < interval '18 years'
  );
$$;

create or replace function public.minor_has_verified_guardian_consent(p_org_id uuid, p_minor_id uuid)
returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.consents c
    join public.guardianships g
      on g.org_id = c.org_id and g.minor_id = c.user_id and g.guardian_id = c.granted_by
    where c.org_id = p_org_id
      and c.user_id = p_minor_id
      and c.purpose = 'terms'
      and c.revoked_at is null
      and c.granted_by is not null
      and c.granted_by <> c.user_id
      and g.verified_at is not null
  );
$$;

-- RLS obrigatória nas 3 novas tabelas
alter table public.guardianships enable row level security;
alter table public.minor_settings enable row level security;
alter table public.content_reports enable row level security;

-- guardianships
create policy guardianships_self_select on public.guardianships for select to authenticated
  using (minor_id = auth.uid() or guardian_id = auth.uid());
create policy guardianships_staff_select on public.guardianships for select to authenticated
  using (public.is_org_staff(org_id));
create policy guardianships_staff_write on public.guardianships for all to authenticated
  using (public.is_org_staff(org_id) and public.org_can_write(org_id))
  with check (public.is_org_staff(org_id) and public.org_can_write(org_id));

-- minor_settings: menor só lê; APENAS responsável verificado altera (RF-25)
create policy minor_settings_minor_select on public.minor_settings for select to authenticated
  using (minor_id = auth.uid());
create policy minor_settings_guardian_select on public.minor_settings for select to authenticated
  using (public.is_guardian_of(org_id, minor_id));
create policy minor_settings_guardian_update on public.minor_settings for update to authenticated
  using (public.is_guardian_of(org_id, minor_id))
  with check (public.is_guardian_of(org_id, minor_id));
create policy minor_settings_staff_insert on public.minor_settings for insert to authenticated
  with check (public.is_org_staff(org_id) and public.org_can_write(org_id));

-- Libera leitura para responsável verificado em workouts, activities e workout_feedbacks
create policy workouts_guardian_select on public.workouts for select to authenticated
  using (athlete_id is not null and public.is_guardian_of(org_id, athlete_id));
create policy activities_guardian_select on public.activities for select to authenticated
  using (public.is_guardian_of(org_id, athlete_id));
create policy feedbacks_guardian_select on public.workout_feedbacks for select to authenticated
  using (public.is_guardian_of(org_id, athlete_id));
create policy consents_guardian_select on public.consents for select to authenticated
  using (public.is_guardian_of(org_id, user_id));
create policy consents_guardian_insert on public.consents for insert to authenticated
  with check (public.is_guardian_of(org_id, user_id) and granted_by = auth.uid());
create policy consents_guardian_update on public.consents for update to authenticated
  using (public.is_guardian_of(org_id, user_id))
  with check (public.is_guardian_of(org_id, user_id));

-- content_reports (canal de denúncia RF-30)
create policy content_reports_member_insert on public.content_reports for insert to authenticated
  with check (reporter_id = auth.uid() and public.is_org_member(org_id));
create policy content_reports_self_select on public.content_reports for select to authenticated
  using (reporter_id = auth.uid());
create policy content_reports_owner_select on public.content_reports for select to authenticated
  using (public.is_org_owner(org_id));
create policy content_reports_owner_update on public.content_reports for update to authenticated
  using (public.is_org_owner(org_id))
  with check (public.is_org_owner(org_id));

-- Atualiza RPC read_anamnesis para liberar responsável verificado (com auditoria transacional)
create or replace function public.read_anamnesis(p_org_id uuid, p_athlete_id uuid)
returns table (
  id uuid,
  org_id uuid,
  athlete_id uuid,
  version int,
  answers jsonb,
  created_at timestamptz
)
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_row public.anamneses%rowtype;
begin
  if v_uid is null then
    raise exception 'UNAUTHORIZED' using errcode = '42501';
  end if;

  if v_uid <> p_athlete_id and not public.is_guardian_of(p_org_id, p_athlete_id) then
    if not (public.is_coach_of(p_org_id, p_athlete_id) or public.is_org_owner(p_org_id)) then
      raise exception 'FORBIDDEN' using errcode = '42501';
    end if;
    if not public.has_active_health_consent(p_org_id, p_athlete_id) then
      raise exception 'CONSENT_REQUIRED' using errcode = '42501';
    end if;
  end if;

  select a.* into v_row
  from public.anamneses a
  where a.org_id = p_org_id and a.athlete_id = p_athlete_id
  order by a.version desc
  limit 1;

  if v_row.id is null then
    return;
  end if;

  insert into public.audit_logs (org_id, actor_id, action, entity, entity_id)
  values (p_org_id, v_uid, 'read_anamnesis', 'anamneses', v_row.id);

  return query
  select v_row.id, v_row.org_id, v_row.athlete_id, v_row.version, v_row.answers, v_row.created_at;
end;
$$;

-- Trigger 1: impede autoaprovação de consentimento por menor de 18 anos (RN-10)
create or replace function public.guard_minor_consent()
returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if public.is_minor_profile(new.user_id) then
    if new.granted_by is null or new.granted_by = new.user_id then
      raise exception 'MINOR_SELF_CONSENT_FORBIDDEN' using errcode = '42501';
    end if;
    if not exists (
      select 1 from public.guardianships g
      where g.org_id = new.org_id
        and g.minor_id = new.user_id
        and g.guardian_id = new.granted_by
        and g.verified_at is not null
    ) then
      raise exception 'GUARDIAN_VERIFICATION_REQUIRED' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_minor_consent on public.consents;
create trigger trg_guard_minor_consent
  before insert on public.consents
  for each row execute function public.guard_minor_consent();

-- Trigger 2: impede coleta de anamnese e atividade de menor sem responsável verificado + consentimento (RN-10)
create or replace function public.guard_minor_data_collection()
returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if public.is_minor_profile(new.athlete_id) then
    if not public.minor_has_verified_guardian_consent(new.org_id, new.athlete_id) then
      raise exception 'MINOR_DATA_COLLECTION_BLOCKED' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_minor_anamneses on public.anamneses;
create trigger trg_guard_minor_anamneses
  before insert on public.anamneses
  for each row execute function public.guard_minor_data_collection();

drop trigger if exists trg_guard_minor_activities on public.activities;
create trigger trg_guard_minor_activities
  before insert on public.activities
  for each row execute function public.guard_minor_data_collection();
