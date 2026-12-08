-- Seed fictício de desenvolvimento (NUNCA usar dados reais nem menores reais)
-- 1 assessoria principal (1 owner, 2 coaches, 8 atletas adultos) + 1 usuário de outra assessoria

do $$
declare
  v_org_a uuid := '11111111-1111-4111-8111-111111111111';
  v_org_b uuid := '22222222-2222-4222-8222-222222222222';
  v_pw text := crypt('CadenciaDev!2026', gen_salt('bf'));

  v_owner_a uuid := 'aaaaaaaa-0000-4000-8000-000000000001';
  v_coach_1 uuid := 'aaaaaaaa-0000-4000-8000-000000000002';
  v_coach_2 uuid := 'aaaaaaaa-0000-4000-8000-000000000003';
  v_outsider uuid := 'bbbbbbbb-0000-4000-8000-000000000001';

  v_athletes uuid[] := array[
    'aaaaaaaa-0000-4000-8000-000000000011'::uuid,
    'aaaaaaaa-0000-4000-8000-000000000012'::uuid,
    'aaaaaaaa-0000-4000-8000-000000000013'::uuid,
    'aaaaaaaa-0000-4000-8000-000000000014'::uuid,
    'aaaaaaaa-0000-4000-8000-000000000015'::uuid,
    'aaaaaaaa-0000-4000-8000-000000000016'::uuid,
    'aaaaaaaa-0000-4000-8000-000000000017'::uuid,
    'aaaaaaaa-0000-4000-8000-000000000018'::uuid
  ];
  v_plan_1 uuid := 'cccccccc-0000-4000-8000-000000000001';
  v_plan_5 uuid := 'cccccccc-0000-4000-8000-000000000005';
  v_i int;
begin
  -- Organizações fictícias
  insert into public.organizations (id, name, slug, plan, billing_status) values
    (v_org_a, 'Assessoria Ritmo Fictício', 'ritmo-ficticio', 'pro', 'active'),
    (v_org_b, 'Assessoria Horizonte Fictício', 'horizonte-ficticio', 'trial', 'trial')
  on conflict (id) do nothing;

  -- Usuários fictícios no auth.users (todos adultos nascidos entre 1985 e 1998)
  insert into auth.users (
    id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, is_sso_user,
    confirmation_token, email_change, email_change_token_new, recovery_token,
    created_at, updated_at
  )
  values
    (v_owner_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'owner@ritmo.test', v_pw, now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, false, '', '', '', '', now(), now()),
    (v_coach_1, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'coach1@ritmo.test', v_pw, now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, false, '', '', '', '', now(), now()),
    (v_coach_2, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'coach2@ritmo.test', v_pw, now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, false, '', '', '', '', now(), now()),
    (v_outsider, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'coach@horizonte.test', v_pw, now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, false, '', '', '', '', now(), now())
  on conflict (id) do update set
    encrypted_password = excluded.encrypted_password,
    email_confirmed_at = coalesce(auth.users.email_confirmed_at, now()),
    raw_app_meta_data = excluded.raw_app_meta_data,
    raw_user_meta_data = excluded.raw_user_meta_data,
    is_sso_user = false,
    confirmation_token = '',
    email_change = '',
    email_change_token_new = '',
    recovery_token = '',
    updated_at = now();

  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  select
    u.id, u.id, u.id::text,
    jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
    'email', now(), now(), now()
  from auth.users u
  where u.id in (v_owner_a, v_coach_1, v_coach_2, v_outsider)
  on conflict (provider_id, provider) do nothing;

  insert into public.profiles (id, full_name, birth_date, timezone) values
    (v_owner_a, 'Carla Fictícia (Owner)', '1986-04-12', 'America/Sao_Paulo'),
    (v_coach_1, 'Bruno Fictício (Coach 1)', '1988-07-20', 'America/Sao_Paulo'),
    (v_coach_2, 'Marina Fictícia (Coach 2)', '1990-11-05', 'America/Sao_Paulo'),
    (v_outsider, 'Diego Fictício (Outra Org)', '1987-02-18', 'America/Sao_Paulo')
  on conflict (id) do nothing;

  insert into public.memberships (org_id, user_id, role, status) values
    (v_org_a, v_owner_a, 'owner', 'active'),
    (v_org_a, v_coach_1, 'coach', 'active'),
    (v_org_a, v_coach_2, 'coach', 'active'),
    (v_org_b, v_outsider, 'owner', 'active')
  on conflict (org_id, user_id) do nothing;

  -- 8 atletas adultos (1..4 com coach_1, 5..8 com coach_2)
  for v_i in 1..8 loop
    insert into auth.users (
      id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, is_sso_user,
      confirmation_token, email_change, email_change_token_new, recovery_token,
      created_at, updated_at
    )
    values (
      v_athletes[v_i],
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      format('atleta%s@ritmo.test', v_i),
      v_pw, now(),
      '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, false,
      '', '', '', '',
      now(), now()
    ) on conflict (id) do update set
      encrypted_password = excluded.encrypted_password,
      email_confirmed_at = coalesce(auth.users.email_confirmed_at, now()),
      raw_app_meta_data = excluded.raw_app_meta_data,
      raw_user_meta_data = excluded.raw_user_meta_data,
      is_sso_user = false,
      confirmation_token = '',
      email_change = '',
      email_change_token_new = '',
      recovery_token = '',
      updated_at = now();

    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      v_athletes[v_i], v_athletes[v_i], v_athletes[v_i]::text,
      jsonb_build_object('sub', v_athletes[v_i]::text, 'email', format('atleta%s@ritmo.test', v_i), 'email_verified', true),
      'email', now(), now(), now()
    ) on conflict (provider_id, provider) do nothing;

    insert into public.profiles (id, full_name, birth_date, timezone)
    values (
      v_athletes[v_i],
      format('Atleta Fictício %s', v_i),
      make_date(1989 + v_i, 3, 10),
      'America/Sao_Paulo'
    ) on conflict (id) do nothing;

    insert into public.memberships (org_id, user_id, role, status)
    values (v_org_a, v_athletes[v_i], 'athlete', 'active')
    on conflict (org_id, user_id) do nothing;

    insert into public.coach_athletes (org_id, coach_id, athlete_id, started_at)
    values (
      v_org_a,
      case when v_i <= 4 then v_coach_1 else v_coach_2 end,
      v_athletes[v_i],
      current_date - 30
    ) on conflict do nothing;

    insert into public.consents (user_id, org_id, purpose, version)
    values (v_athletes[v_i], v_org_a, 'terms', '2026-12')
    on conflict do nothing;
  end loop;

  -- Consentimento health_data ativo para atleta 1 e revogado para atleta 2
  insert into public.consents (user_id, org_id, purpose, version, revoked_at) values
    (v_athletes[1], v_org_a, 'health_data', '2026-12', null),
    (v_athletes[2], v_org_a, 'health_data', '2026-12', now())
  on conflict do nothing;

  -- Anamneses fictícias para atleta 1 e atleta 2
  insert into public.anamneses (org_id, athlete_id, version, answers) values
    (v_org_a, v_athletes[1], 1, '{"fictitious":true,"clearedForRunning":true}'::jsonb),
    (v_org_a, v_athletes[2], 1, '{"fictitious":true,"clearedForRunning":true}'::jsonb)
  on conflict (org_id, athlete_id, version) do nothing;

  -- Planilhas e treinos de teste para atleta 1 (coach_1) e atleta 5 (coach_2)
  insert into public.training_plans (id, org_id, athlete_id, coach_id, name, starts_on, ends_on, status) values
    (v_plan_1, v_org_a, v_athletes[1], v_coach_1, 'Ciclo Base 10K (Atleta 1)', current_date, current_date + 28, 'published'),
    (v_plan_5, v_org_a, v_athletes[5], v_coach_2, 'Ciclo Base 5K (Atleta 5)', current_date, current_date + 28, 'published')
  on conflict (id) do nothing;

  insert into public.workouts (org_id, plan_id, athlete_id, scheduled_on, type, title, structure, planned_distance_m, planned_duration_s)
  values
    (v_org_a, v_plan_1, v_athletes[1], current_date, 'easy', 'Rodagem leve Z2', '{"version":1,"steps":[{"kind":"work","distance_m":6000,"zone":2}]}'::jsonb, 6000, 1980),
    (v_org_a, v_plan_5, v_athletes[5], current_date, 'easy', 'Rodagem leve Z2', '{"version":1,"steps":[{"kind":"work","distance_m":5000,"zone":2}]}'::jsonb, 5000, 1700);

  insert into public.pace_zone_sets (org_id, athlete_id, valid_from, method, zones) values
    (v_org_a, v_athletes[1], current_date - 7, 'manual', '[{"z":1,"min_s_km":360,"max_s_km":390}]'::jsonb)
  on conflict (org_id, athlete_id, valid_from) do nothing;
end $$;
