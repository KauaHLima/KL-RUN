-- Bloco 6: Buckets privados de Storage (activity-files e feedback-photos) + leitura de feedbacks
-- Aplicar somente no projeto Supabase de desenvolvimento após confirmação.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'activity-files',
    'activity-files',
    false,
    20971520, -- 20 MB
    array['application/octet-stream', 'application/gpx+xml', 'application/xml', 'text/xml']
  ),
  (
    'feedback-photos',
    'feedback-photos',
    false,
    5242880, -- 5 MB
    array['image/jpeg', 'image/png', 'image/webp']
  )
on conflict (id) do nothing;

-- Políticas de Storage: caminho obrigatório {org_id}/{athlete_id}/{uuid}
create policy activity_files_athlete_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'activity-files'
    and (storage.foldername(name))[2] = auth.uid()::text
    and public.is_org_member(((storage.foldername(name))[1])::uuid)
  );

create policy activity_files_athlete_select on storage.objects for select to authenticated
  using (
    bucket_id = 'activity-files'
    and (storage.foldername(name))[2] = auth.uid()::text
  );

create policy activity_files_staff_select on storage.objects for select to authenticated
  using (
    bucket_id = 'activity-files'
    and (
      public.is_coach_of(((storage.foldername(name))[1])::uuid, ((storage.foldername(name))[2])::uuid)
      or public.is_org_owner(((storage.foldername(name))[1])::uuid)
    )
  );

create policy feedback_photos_athlete_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'feedback-photos'
    and (storage.foldername(name))[2] = auth.uid()::text
    and public.is_org_member(((storage.foldername(name))[1])::uuid)
  );

create policy feedback_photos_athlete_select on storage.objects for select to authenticated
  using (
    bucket_id = 'feedback-photos'
    and (storage.foldername(name))[2] = auth.uid()::text
  );

create policy feedback_photos_staff_select on storage.objects for select to authenticated
  using (
    bucket_id = 'feedback-photos'
    and public.has_active_health_consent(((storage.foldername(name))[1])::uuid, ((storage.foldername(name))[2])::uuid)
    and (
      public.is_coach_of(((storage.foldername(name))[1])::uuid, ((storage.foldername(name))[2])::uuid)
      or public.is_org_owner(((storage.foldername(name))[1])::uuid)
    )
  );

-- Colunas opcionais em workout_feedbacks (foto privada e marcação de leitura pelo treinador)
alter table public.workout_feedbacks
  add column if not exists photo_path text,
  add column if not exists coach_read_at timestamptz;

create policy feedbacks_staff_mark_read on public.workout_feedbacks for update to authenticated
  using (
    public.org_can_write(org_id)
    and public.has_active_health_consent(org_id, athlete_id)
    and (public.is_coach_of(org_id, athlete_id) or public.is_org_owner(org_id))
  )
  with check (
    public.org_can_write(org_id)
    and public.has_active_health_consent(org_id, athlete_id)
    and (public.is_coach_of(org_id, athlete_id) or public.is_org_owner(org_id))
  );
