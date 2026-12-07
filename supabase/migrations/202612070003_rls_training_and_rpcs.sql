-- Bloco 2: Políticas RLS das tabelas de treino, atividades, feedback, convites e RPCs auditadas

-- 7) goals
create policy goals_athlete_select on public.goals for select to authenticated
  using (athlete_id = auth.uid());
create policy goals_athlete_insert on public.goals for insert to authenticated
  with check (athlete_id = auth.uid() and public.is_org_member(org_id));
create policy goals_athlete_update on public.goals for update to authenticated
  using (athlete_id = auth.uid()) with check (athlete_id = auth.uid());
create policy goals_coach_select on public.goals for select to authenticated
  using (public.is_coach_of(org_id, athlete_id));
create policy goals_owner_select on public.goals for select to authenticated
  using (public.is_org_owner(org_id));

-- 8) fitness_tests
create policy fitness_tests_athlete_select on public.fitness_tests for select to authenticated
  using (athlete_id = auth.uid());
create policy fitness_tests_coach_select on public.fitness_tests for select to authenticated
  using (public.is_coach_of(org_id, athlete_id));
create policy fitness_tests_coach_insert on public.fitness_tests for insert to authenticated
  with check (public.is_coach_of(org_id, athlete_id) and public.org_can_write(org_id));
create policy fitness_tests_owner_select on public.fitness_tests for select to authenticated
  using (public.is_org_owner(org_id));
create policy fitness_tests_owner_insert on public.fitness_tests for insert to authenticated
  with check (public.is_org_owner(org_id) and public.org_can_write(org_id));

-- 9) pace_zone_sets (APPEND-ONLY: apenas SELECT e INSERT; sem UPDATE/DELETE)
create policy pace_zone_sets_athlete_select on public.pace_zone_sets for select to authenticated
  using (athlete_id = auth.uid());
create policy pace_zone_sets_coach_select on public.pace_zone_sets for select to authenticated
  using (public.is_coach_of(org_id, athlete_id));
create policy pace_zone_sets_coach_insert on public.pace_zone_sets for insert to authenticated
  with check (public.is_coach_of(org_id, athlete_id) and public.org_can_write(org_id));
create policy pace_zone_sets_owner_select on public.pace_zone_sets for select to authenticated
  using (public.is_org_owner(org_id));
create policy pace_zone_sets_owner_insert on public.pace_zone_sets for insert to authenticated
  with check (public.is_org_owner(org_id) and public.org_can_write(org_id));

-- 10) training_plans
create policy training_plans_athlete_select on public.training_plans for select to authenticated
  using (athlete_id = auth.uid());
create policy training_plans_coach_select on public.training_plans for select to authenticated
  using ((athlete_id is null and public.is_org_staff(org_id)) or public.is_coach_of(org_id, athlete_id));
create policy training_plans_coach_insert on public.training_plans for insert to authenticated
  with check (((athlete_id is null and public.is_org_staff(org_id)) or public.is_coach_of(org_id, athlete_id)) and public.org_can_write(org_id));
create policy training_plans_coach_update on public.training_plans for update to authenticated
  using (((athlete_id is null and public.is_org_staff(org_id)) or public.is_coach_of(org_id, athlete_id)) and public.org_can_write(org_id))
  with check (((athlete_id is null and public.is_org_staff(org_id)) or public.is_coach_of(org_id, athlete_id)) and public.org_can_write(org_id));
create policy training_plans_owner_select on public.training_plans for select to authenticated
  using (public.is_org_owner(org_id));
create policy training_plans_owner_write on public.training_plans for all to authenticated
  using (public.is_org_owner(org_id) and public.org_can_write(org_id))
  with check (public.is_org_owner(org_id) and public.org_can_write(org_id));

-- 11) plan_weeks
create policy plan_weeks_member_select on public.plan_weeks for select to authenticated
  using (exists (select 1 from public.training_plans tp where tp.id = plan_weeks.plan_id));
create policy plan_weeks_staff_write on public.plan_weeks for all to authenticated
  using (public.is_org_staff(org_id) and public.org_can_write(org_id) and exists (select 1 from public.training_plans tp where tp.id = plan_weeks.plan_id))
  with check (public.is_org_staff(org_id) and public.org_can_write(org_id) and exists (select 1 from public.training_plans tp where tp.id = plan_weeks.plan_id));

-- 12) workouts
create policy workouts_athlete_select on public.workouts for select to authenticated
  using (athlete_id = auth.uid());
create policy workouts_athlete_update on public.workouts for update to authenticated
  using (athlete_id = auth.uid()) with check (athlete_id = auth.uid());
create policy workouts_coach_select on public.workouts for select to authenticated
  using (public.is_coach_of(org_id, athlete_id));
create policy workouts_coach_insert on public.workouts for insert to authenticated
  with check (public.is_coach_of(org_id, athlete_id) and public.org_can_write(org_id));
create policy workouts_coach_update on public.workouts for update to authenticated
  using (public.is_coach_of(org_id, athlete_id) and public.org_can_write(org_id))
  with check (public.is_coach_of(org_id, athlete_id) and public.org_can_write(org_id));
create policy workouts_coach_delete on public.workouts for delete to authenticated
  using (public.is_coach_of(org_id, athlete_id) and public.org_can_write(org_id));
create policy workouts_template_select on public.workouts for select to authenticated
  using (athlete_id is null and public.is_org_staff(org_id));
create policy workouts_template_write on public.workouts for all to authenticated
  using (athlete_id is null and public.is_org_staff(org_id) and public.org_can_write(org_id))
  with check (athlete_id is null and public.is_org_staff(org_id) and public.org_can_write(org_id));
create policy workouts_owner_select on public.workouts for select to authenticated
  using (public.is_org_owner(org_id));
create policy workouts_owner_write on public.workouts for all to authenticated
  using (public.is_org_owner(org_id) and public.org_can_write(org_id))
  with check (public.is_org_owner(org_id) and public.org_can_write(org_id));

-- 13) activities (atleta lê e exporta mesmo em read_only)
create policy activities_athlete_select on public.activities for select to authenticated
  using (athlete_id = auth.uid());
create policy activities_athlete_insert on public.activities for insert to authenticated
  with check (athlete_id = auth.uid() and public.is_org_member(org_id));
create policy activities_coach_select on public.activities for select to authenticated
  using (public.is_coach_of(org_id, athlete_id));
create policy activities_owner_select on public.activities for select to authenticated
  using (public.is_org_owner(org_id));

-- 14) workout_feedbacks (treinador só lê com consentimento health_data ativo — RN-05)
create policy feedbacks_athlete_select on public.workout_feedbacks for select to authenticated
  using (athlete_id = auth.uid());
create policy feedbacks_athlete_insert on public.workout_feedbacks for insert to authenticated
  with check (athlete_id = auth.uid() and public.is_org_member(org_id));
create policy feedbacks_coach_select on public.workout_feedbacks for select to authenticated
  using (public.is_coach_of(org_id, athlete_id) and public.has_active_health_consent(org_id, athlete_id));
create policy feedbacks_owner_select on public.workout_feedbacks for select to authenticated
  using (public.is_org_owner(org_id) and public.has_active_health_consent(org_id, athlete_id));

-- 15) coach_replies
create policy coach_replies_athlete_select on public.coach_replies for select to authenticated
  using (exists (
    select 1 from public.workout_feedbacks wf
    where wf.id = coach_replies.feedback_id and wf.athlete_id = auth.uid()
  ));
create policy coach_replies_coach_select on public.coach_replies for select to authenticated
  using (exists (
    select 1 from public.workout_feedbacks wf
    where wf.id = coach_replies.feedback_id and public.is_coach_of(wf.org_id, wf.athlete_id)
  ));
create policy coach_replies_coach_insert on public.coach_replies for insert to authenticated
  with check (
    coach_id = auth.uid() and public.org_can_write(org_id) and exists (
      select 1 from public.workout_feedbacks wf
      where wf.id = coach_replies.feedback_id and public.is_coach_of(wf.org_id, wf.athlete_id)
    )
  );
create policy coach_replies_owner_select on public.coach_replies for select to authenticated
  using (public.is_org_owner(org_id));

-- 16) invitations
create policy invitations_staff_select on public.invitations for select to authenticated
  using (public.is_org_staff(org_id));
create policy invitations_owner_insert on public.invitations for insert to authenticated
  with check (public.is_org_owner(org_id) and public.org_can_write(org_id) and invited_by = auth.uid());
create policy invitations_coach_insert_athlete on public.invitations for insert to authenticated
  with check (
    public.is_org_staff(org_id) and public.org_can_write(org_id)
    and role = 'athlete' and invited_by = auth.uid()
  );

-- 17) webhook_events (apenas service_role no servidor; nenhuma política para authenticated/anon)
-- 18) audit_logs (leitura apenas pelo owner da própria org; inserção via funções security definer)
create policy audit_logs_owner_select on public.audit_logs for select to authenticated
  using (org_id is not null and public.is_org_owner(org_id));

-- RPC 1: Leitura auditada de anamnese (LGPD art. 11)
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

  if v_uid <> p_athlete_id then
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

grant execute on function public.read_anamnesis(uuid, uuid) to authenticated;

-- RPC 2: Owner cria assessoria e recebe membership atomicamente
create or replace function public.create_organization_with_owner(p_name text, p_slug text)
returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_org_id uuid;
begin
  if v_uid is null then
    raise exception 'UNAUTHORIZED' using errcode = '42501';
  end if;

  insert into public.organizations (name, slug)
  values (trim(p_name), lower(trim(p_slug)))
  returning id into v_org_id;

  insert into public.memberships (org_id, user_id, role, status)
  values (v_org_id, v_uid, 'owner', 'active');

  return v_org_id;
end;
$$;

grant execute on function public.create_organization_with_owner(text, text) to authenticated;

-- RPC 3: Aceite idempotente de convite com registro de consentimentos separados
create or replace function public.accept_invitation(
  p_token_hash text,
  p_terms_version text,
  p_health_consent_version text default null
)
returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_inv public.invitations%rowtype;
begin
  if v_uid is null then
    raise exception 'UNAUTHORIZED' using errcode = '42501';
  end if;

  select * into v_inv
  from public.invitations
  where token_hash = p_token_hash
  for update;

  if v_inv.id is null then
    raise exception 'INVITATION_NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_inv.accepted_at is not null then
    raise exception 'INVITATION_ALREADY_USED' using errcode = '23505';
  end if;
  if v_inv.expires_at < now() then
    raise exception 'INVITATION_EXPIRED' using errcode = '22023';
  end if;
  if not public.org_can_write(v_inv.org_id) then
    raise exception 'ORG_READ_ONLY' using errcode = '42501';
  end if;

  insert into public.memberships (org_id, user_id, role, status)
  values (v_inv.org_id, v_uid, v_inv.role, 'active')
  on conflict (org_id, user_id) do update set status = 'active', role = excluded.role;

  if v_inv.role = 'athlete' then
    insert into public.coach_athletes (org_id, coach_id, athlete_id)
    values (v_inv.org_id, v_inv.invited_by, v_uid);
  end if;

  insert into public.consents (user_id, org_id, purpose, version)
  values (v_uid, v_inv.org_id, 'terms', p_terms_version);

  if p_health_consent_version is not null then
    insert into public.consents (user_id, org_id, purpose, version)
    values (v_uid, v_inv.org_id, 'health_data', p_health_consent_version);
  end if;

  update public.invitations set accepted_at = now() where id = v_inv.id;

  return v_inv.org_id;
end;
$$;

grant execute on function public.accept_invitation(text, text, text) to authenticated;
