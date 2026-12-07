-- Bloco 7: Recordes pessoais, notificações in-app e assinaturas Web Push (VAPID)
-- Aplicar somente no projeto Supabase de desenvolvimento após confirmação.

alter table public.profiles
  add column if not exists quiet_hours_start smallint not null default 21 check (quiet_hours_start between 0 and 23),
  add column if not exists quiet_hours_end smallint not null default 7 check (quiet_hours_end between 0 and 23),
  add column if not exists notify_workout_published boolean not null default true,
  add column if not exists notify_feedback_replied boolean not null default true,
  add column if not exists notify_daily_reminder boolean not null default true;

create table public.personal_records (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  athlete_id uuid not null references public.profiles(id) on delete cascade,
  distance_key text not null check (distance_key in ('5K', '10K', '21.1K', '42.2K')),
  duration_s int not null check (duration_s > 0),
  activity_id uuid not null references public.activities(id) on delete cascade,
  achieved_at timestamptz not null,
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  unique (athlete_id, distance_key, activity_id)
);
create index personal_records_org_athlete_idx on public.personal_records (org_id, athlete_id, distance_key);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('workout_published', 'feedback_replied', 'daily_reminder')),
  title text not null,
  body text not null,
  href text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_created_idx on public.notifications (user_id, created_at desc);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

-- RLS obrigatória em todas as 3 tabelas novas
alter table public.personal_records enable row level security;
alter table public.notifications enable row level security;
alter table public.push_subscriptions enable row level security;

-- personal_records
create policy personal_records_athlete_select on public.personal_records for select to authenticated
  using (athlete_id = auth.uid());
create policy personal_records_athlete_write on public.personal_records for all to authenticated
  using (athlete_id = auth.uid())
  with check (athlete_id = auth.uid() and public.is_org_member(org_id));
create policy personal_records_coach_select on public.personal_records for select to authenticated
  using (public.is_coach_of(org_id, athlete_id));
create policy personal_records_owner_select on public.personal_records for select to authenticated
  using (public.is_org_owner(org_id));

-- notifications: cada usuário lê e marca como lida APENAS as próprias notificações
create policy notifications_self_select on public.notifications for select to authenticated
  using (user_id = auth.uid());
create policy notifications_self_update on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notifications_staff_insert on public.notifications for insert to authenticated
  with check (public.is_org_staff(org_id) and public.org_can_write(org_id));

-- push_subscriptions: isolamento estrito por user_id (nunca vaza entre atletas)
create policy push_subscriptions_self_select on public.push_subscriptions for select to authenticated
  using (user_id = auth.uid());
create policy push_subscriptions_self_insert on public.push_subscriptions for insert to authenticated
  with check (user_id = auth.uid() and public.is_org_member(org_id));
create policy push_subscriptions_self_delete on public.push_subscriptions for delete to authenticated
  using (user_id = auth.uid());
