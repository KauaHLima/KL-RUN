-- Bloco 2: Schema MVP do Cadência (18 tabelas)
-- Rollback seguro: reverter apenas em ambiente de desenvolvimento via migration dedicada.

create extension if not exists btree_gist;
create extension if not exists pgcrypto;

create type public.org_role as enum ('owner', 'coach', 'athlete');
create type public.workout_type as enum (
  'easy', 'regenerative', 'fartlek', 'interval', 'tempo', 'long', 'race', 'strength', 'rest'
);
create type public.workout_status as enum ('planned', 'done', 'partial', 'skipped');
create type public.activity_source as enum ('manual', 'fit_upload', 'garmin', 'strava');

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  plan text not null default 'trial',
  billing_status text not null default 'trial'
    check (billing_status in ('trial', 'active', 'past_due', 'read_only')),
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text,
  birth_date date,
  privacy_radius_m int not null default 300 check (privacy_radius_m >= 0),
  timezone text not null default 'America/Sao_Paulo',
  created_at timestamptz not null default now()
);

create table public.memberships (
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.org_role not null,
  status text not null default 'active' check (status in ('active', 'inactive')),
  primary key (org_id, user_id)
);
create index memberships_user_id_idx on public.memberships (user_id);
create index memberships_org_role_idx on public.memberships (org_id, role) where status = 'active';

create table public.coach_athletes (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  coach_id uuid not null references public.profiles(id),
  athlete_id uuid not null references public.profiles(id),
  started_at date not null default current_date,
  ended_at date,
  check (ended_at is null or ended_at > started_at),
  exclude using gist (
    org_id with =,
    athlete_id with =,
    daterange(started_at, ended_at, '[)') with &&
  )
);
create index coach_athletes_org_coach_idx on public.coach_athletes (org_id, coach_id) where ended_at is null;
create index coach_athletes_org_athlete_idx on public.coach_athletes (org_id, athlete_id);

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  org_id uuid not null references public.organizations(id) on delete cascade,
  purpose text not null check (purpose in ('health_data', 'terms', 'marketing')),
  version text not null,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index consents_org_user_purpose_idx on public.consents (org_id, user_id, purpose) where revoked_at is null;

create table public.anamneses (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  athlete_id uuid not null references public.profiles(id) on delete cascade,
  version int not null check (version > 0),
  answers jsonb not null,
  created_at timestamptz not null default now(),
  unique (org_id, athlete_id, version)
);
create index anamneses_org_athlete_idx on public.anamneses (org_id, athlete_id);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  athlete_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  race_date date not null,
  distance_m int not null check (distance_m > 0),
  target_time_s int check (target_time_s is null or target_time_s > 0)
);
create index goals_org_athlete_idx on public.goals (org_id, athlete_id);

create table public.fitness_tests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  athlete_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null default '3k',
  tested_on date not null,
  distance_m int not null check (distance_m > 0),
  duration_s int not null check (duration_s > 0),
  source public.activity_source not null default 'manual'
);
create index fitness_tests_org_athlete_idx on public.fitness_tests (org_id, athlete_id);

create table public.pace_zone_sets (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  athlete_id uuid not null references public.profiles(id) on delete cascade,
  valid_from date not null,
  method text not null check (method in ('vdot', 'time_trial', 'manual')),
  test_id uuid references public.fitness_tests(id),
  zones jsonb not null,
  unique (org_id, athlete_id, valid_from)
);
create index pace_zone_sets_org_athlete_idx on public.pace_zone_sets (org_id, athlete_id);

create table public.training_plans (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  athlete_id uuid references public.profiles(id) on delete cascade,
  coach_id uuid not null references public.profiles(id),
  name text not null,
  starts_on date not null,
  ends_on date not null,
  is_template boolean not null default false,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  check (ends_on >= starts_on)
);
create index training_plans_org_athlete_idx on public.training_plans (org_id, athlete_id);

create table public.plan_weeks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  plan_id uuid not null references public.training_plans(id) on delete cascade,
  week_index int not null check (week_index > 0),
  starts_on date not null,
  focus text,
  unique (plan_id, week_index)
);
create index plan_weeks_org_plan_idx on public.plan_weeks (org_id, plan_id);

create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  plan_id uuid not null references public.training_plans(id) on delete cascade,
  week_id uuid references public.plan_weeks(id) on delete cascade,
  athlete_id uuid references public.profiles(id) on delete cascade,
  pace_zone_set_id uuid references public.pace_zone_sets(id),
  scheduled_on date not null,
  type public.workout_type not null,
  title text not null,
  structure jsonb not null,
  planned_distance_m int check (planned_distance_m is null or planned_distance_m >= 0),
  planned_duration_s int check (planned_duration_s is null or planned_duration_s >= 0),
  status public.workout_status not null default 'planned',
  coach_notes text
);
create index workouts_org_athlete_date_idx on public.workouts (org_id, athlete_id, scheduled_on);
create index workouts_plan_idx on public.workouts (plan_id);

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  athlete_id uuid not null references public.profiles(id) on delete cascade,
  workout_id uuid references public.workouts(id) on delete set null,
  source public.activity_source not null,
  external_id text,
  file_hash text,
  best_efforts jsonb,
  started_at timestamptz not null,
  distance_m int not null check (distance_m >= 0),
  duration_s int not null check (duration_s > 0),
  avg_pace_s_km int check (avg_pace_s_km is null or avg_pace_s_km > 0),
  avg_hr smallint check (avg_hr is null or avg_hr > 0),
  elevation_gain_m int check (elevation_gain_m is null or elevation_gain_m >= 0),
  route_geojson jsonb,
  raw_file_path text,
  unique (source, external_id)
);
create index activities_org_athlete_started_idx on public.activities (org_id, athlete_id, started_at desc);
create unique index activities_athlete_file_hash_uidx
  on public.activities (athlete_id, file_hash) where file_hash is not null;

create table public.workout_feedbacks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  workout_id uuid not null references public.workouts(id) on delete cascade,
  athlete_id uuid not null references public.profiles(id) on delete cascade,
  feeling smallint not null check (feeling between 1 and 6),
  rpe smallint check (rpe between 1 and 10),
  note text,
  created_at timestamptz not null default now()
);
create index workout_feedbacks_org_workout_idx on public.workout_feedbacks (org_id, workout_id);

create table public.coach_replies (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  feedback_id uuid not null references public.workout_feedbacks(id) on delete cascade,
  coach_id uuid not null references public.profiles(id),
  body text not null,
  created_at timestamptz not null default now()
);
create index coach_replies_org_feedback_idx on public.coach_replies (org_id, feedback_id);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  email text,
  role public.org_role not null,
  token_hash text not null unique,
  invited_by uuid not null references public.profiles(id),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create index invitations_org_idx on public.invitations (org_id);

create table public.webhook_events (
  provider text not null,
  event_id text not null,
  received_at timestamptz not null default now(),
  primary key (provider, event_id)
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  org_id uuid references public.organizations(id) on delete set null,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity text not null,
  entity_id uuid,
  ip inet,
  created_at timestamptz not null default now()
);
create index audit_logs_org_created_idx on public.audit_logs (org_id, created_at desc);

-- Append-only em pace_zone_sets: revoga UPDATE e DELETE dos papéis da aplicação
revoke update, delete on public.pace_zone_sets from authenticated, anon;

-- Anamnese: proíbe SELECT direto pelo cliente (leitura exclusiva via RPC auditada)
revoke select on public.anamneses from authenticated, anon;
