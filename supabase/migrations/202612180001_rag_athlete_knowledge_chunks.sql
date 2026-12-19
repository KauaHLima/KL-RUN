-- RAG Esportivo Kloop: extensão pgvector, tabela athlete_knowledge_chunks, RLS e RPC match_athlete_chunks

create extension if not exists vector;

create table if not exists public.athlete_knowledge_chunks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  athlete_id uuid not null references public.profiles(id) on delete cascade,
  source_type text not null check (source_type in ('workout', 'coach_feedback', 'pb_profile')),
  source_id text not null,
  content text not null,
  metadata jsonb not null default '{}'::jsonb,
  embedding vector(768) not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (athlete_id, source_type, source_id)
);

create index if not exists athlete_knowledge_chunks_org_athlete_idx
  on public.athlete_knowledge_chunks (org_id, athlete_id);

create index if not exists athlete_knowledge_chunks_embedding_hnsw_idx
  on public.athlete_knowledge_chunks
  using hnsw (embedding vector_cosine_ops);

alter table public.athlete_knowledge_chunks enable row level security;

drop policy if exists athlete_knowledge_chunks_select on public.athlete_knowledge_chunks;
create policy athlete_knowledge_chunks_select
  on public.athlete_knowledge_chunks
  for select
  to authenticated
  using (
    (athlete_id = auth.uid() and public.is_org_member(org_id))
    or public.is_org_staff(org_id)
  );

drop policy if exists athlete_knowledge_chunks_insert on public.athlete_knowledge_chunks;
create policy athlete_knowledge_chunks_insert
  on public.athlete_knowledge_chunks
  for insert
  to authenticated
  with check (
    (athlete_id = auth.uid() and public.is_org_member(org_id))
    or public.is_org_staff(org_id)
  );

drop policy if exists athlete_knowledge_chunks_update on public.athlete_knowledge_chunks;
create policy athlete_knowledge_chunks_update
  on public.athlete_knowledge_chunks
  for update
  to authenticated
  using (
    (athlete_id = auth.uid() and public.is_org_member(org_id))
    or public.is_org_staff(org_id)
  )
  with check (
    (athlete_id = auth.uid() and public.is_org_member(org_id))
    or public.is_org_staff(org_id)
  );

drop policy if exists athlete_knowledge_chunks_delete on public.athlete_knowledge_chunks;
create policy athlete_knowledge_chunks_delete
  on public.athlete_knowledge_chunks
  for delete
  to authenticated
  using (
    (athlete_id = auth.uid() and public.is_org_member(org_id))
    or public.is_org_staff(org_id)
  );

create or replace function public.match_athlete_chunks(
  query_embedding vector(768),
  target_athlete_id uuid,
  target_org_id uuid,
  match_count int default 8
)
returns table (
  id uuid,
  source_type text,
  source_id text,
  content text,
  metadata jsonb,
  similarity float
)
language plpgsql
stable
security invoker
set search_path = public, extensions, pg_temp
as $$
begin
  if not (
    (auth.uid() = target_athlete_id and public.is_org_member(target_org_id))
    or public.is_org_staff(target_org_id)
  ) then
    raise exception 'Acesso negado aos dados deste atleta.' using errcode = '42501';
  end if;

  return query
  select
    akc.id,
    akc.source_type,
    akc.source_id,
    akc.content,
    akc.metadata,
    (1 - (akc.embedding <=> query_embedding))::float as similarity
  from public.athlete_knowledge_chunks akc
  where akc.org_id = target_org_id
    and akc.athlete_id = target_athlete_id
  order by akc.embedding <=> query_embedding
  limit greatest(1, least(coalesce(match_count, 8), 20));
end;
$$;

grant execute on function public.match_athlete_chunks(vector(768), uuid, uuid, int) to authenticated;
