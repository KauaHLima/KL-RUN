-- Bloco 8: Hardening de RLS (achados da auditoria), rate limiting em Postgres e auditoria LGPD
-- Aplicar somente no projeto Supabase de desenvolvimento após confirmação.

-- 1) Correção Bloqueante #1: atleta precisa atualizar workout_id e excluir próprias atividades
create policy activities_athlete_update on public.activities for update to authenticated
  using (athlete_id = auth.uid())
  with check (athlete_id = auth.uid() and public.is_org_member(org_id));

create policy activities_athlete_delete on public.activities for delete to authenticated
  using (athlete_id = auth.uid());

-- 2) Correção Bloqueante #2: atleta só pode alterar status em workouts (nunca structure/pace_zone_set_id/org_id)
create or replace function public.guard_athlete_workout_update()
returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() = old.athlete_id and not public.is_org_staff(old.org_id) then
    if new.org_id <> old.org_id
      or new.plan_id <> old.plan_id
      or new.athlete_id is distinct from old.athlete_id
      or new.pace_zone_set_id is distinct from old.pace_zone_set_id
      or new.structure is distinct from old.structure
      or new.scheduled_on <> old.scheduled_on
      or new.title <> old.title
    then
      raise exception 'ATHLETE_WORKOUT_IMMUTABLE_FIELDS' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_athlete_workout_update on public.workouts;
create trigger trg_guard_athlete_workout_update
  before update on public.workouts
  for each row execute function public.guard_athlete_workout_update();

-- 3) Correção Bloqueante #3: push_subscriptions permite UPDATE apenas no próprio registro (upsert seguro)
create policy push_subscriptions_self_update on public.push_subscriptions for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.is_org_member(org_id));

-- 4) Correção Importante: notifications_staff_insert exige que destinatário pertença à mesma org
drop policy if exists notifications_staff_insert on public.notifications;
create policy notifications_staff_insert on public.notifications for insert to authenticated
  with check (
    public.is_org_staff(org_id)
    and public.org_can_write(org_id)
    and exists (
      select 1 from public.memberships m
      where m.org_id = notifications.org_id and m.user_id = notifications.user_id and m.status = 'active'
    )
  );

-- 5) Rate limiting por janela deslizante no Postgres (sem serviço externo)
create table if not exists public.rate_limits (
  id bigint generated always as identity primary key,
  bucket_key text not null,
  created_at timestamptz not null default now()
);
create index if not exists rate_limits_key_created_idx on public.rate_limits (bucket_key, created_at desc);
alter table public.rate_limits enable row level security;
-- Sem políticas para authenticated/anon: acesso exclusivo via função security definer

create or replace function public.check_rate_limit(
  p_bucket_key text,
  p_max_hits int,
  p_window_seconds int
)
returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_cutoff timestamptz := now() - make_interval(secs => p_window_seconds);
  v_count int;
begin
  delete from public.rate_limits
  where bucket_key = p_bucket_key and created_at < v_cutoff;

  select count(*) into v_count
  from public.rate_limits
  where bucket_key = p_bucket_key and created_at >= v_cutoff;

  if v_count >= p_max_hits then
    return false;
  end if;

  insert into public.rate_limits (bucket_key) values (p_bucket_key);
  return true;
end;
$$;

grant execute on function public.check_rate_limit(text, int, int) to anon, authenticated;

-- 6) RPC auditada para o titular registrar exportação/exclusão (inclusive em read_only)
create or replace function public.log_self_lgpd_event(p_org_id uuid, p_action text)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'UNAUTHORIZED' using errcode = '42501';
  end if;
  if p_action not in ('export_data', 'delete_account') then
    raise exception 'INVALID_ACTION' using errcode = '22023';
  end if;

  insert into public.audit_logs (org_id, actor_id, action, entity, entity_id)
  values (p_org_id, v_uid, p_action, 'profiles', v_uid);
end;
$$;

grant execute on function public.log_self_lgpd_event(uuid, text) to authenticated;
