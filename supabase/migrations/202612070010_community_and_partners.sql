-- Bloco 13: Comunidade (stories 24h), reações, parceiros (cupons) e diretório de profissionais
-- Aplicar somente no projeto Supabase de desenvolvimento após confirmação.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'story-media',
  'story-media',
  false,
  10485760, -- 10 MB
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

create or replace function public.can_access_stories(p_org_id uuid)
returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select public.is_org_member(p_org_id)
    and (
      not public.is_minor_profile(auth.uid())
      or exists (
        select 1 from public.minor_settings ms
        where ms.minor_id = auth.uid()
          and ms.org_id = p_org_id
          and ms.stories_enabled = true
      )
    );
$$;

create or replace function public.can_access_coupons(p_org_id uuid)
returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  -- RN-08: menores nunca acessam cupons, parceiros ou diretório comercial
  select public.is_org_member(p_org_id)
    and not public.is_minor_profile(auth.uid());
$$;

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  caption text,
  media_path text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours')
);
create index if not exists posts_org_expires_idx on public.posts (org_id, expires_at desc);

create table if not exists public.post_reactions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  reaction text not null check (reaction in ('clap', 'fire', 'strong')),
  created_at timestamptz not null default now(),
  unique (post_id, user_id)
);
create index if not exists post_reactions_post_idx on public.post_reactions (post_id);

create table if not exists public.partners (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  category text not null,
  coupon_code text not null,
  partner_url text,
  description text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists partners_org_active_idx on public.partners (org_id) where active = true;

create table if not exists public.professionals (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  specialty text not null,
  contact_url text,
  city text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists professionals_org_active_idx on public.professionals (org_id) where active = true;

-- RLS obrigatória em todas as 4 tabelas novas
alter table public.posts enable row level security;
alter table public.post_reactions enable row level security;
alter table public.partners enable row level security;
alter table public.professionals enable row level security;

-- posts (stories 24h fechados à org_id e ocultos para menores com stories_enabled = false)
create policy posts_org_active_select on public.posts for select to authenticated
  using (public.can_access_stories(org_id) and expires_at > now());
create policy posts_org_insert on public.posts for insert to authenticated
  with check (author_id = auth.uid() and public.can_access_stories(org_id) and public.org_can_write(org_id));
create policy posts_author_or_owner_delete on public.posts for delete to authenticated
  using (author_id = auth.uid() or public.is_org_owner(org_id));

-- post_reactions
create policy post_reactions_org_select on public.post_reactions for select to authenticated
  using (public.can_access_stories(org_id));
create policy post_reactions_self_insert on public.post_reactions for insert to authenticated
  with check (user_id = auth.uid() and public.can_access_stories(org_id));
create policy post_reactions_self_delete on public.post_reactions for delete to authenticated
  using (user_id = auth.uid());

-- partners (RN-06 e RN-08: leitura apenas para adultos da org; CRUD apenas owner)
create policy partners_adult_select on public.partners for select to authenticated
  using (active = true and public.can_access_coupons(org_id));
create policy partners_owner_select_all on public.partners for select to authenticated
  using (public.is_org_owner(org_id));
create policy partners_owner_write on public.partners for all to authenticated
  using (public.is_org_owner(org_id) and public.org_can_write(org_id))
  with check (public.is_org_owner(org_id) and public.org_can_write(org_id));

-- professionals (RN-06 e RN-08: leitura apenas para adultos da org; CRUD apenas owner)
create policy professionals_adult_select on public.professionals for select to authenticated
  using (active = true and public.can_access_coupons(org_id));
create policy professionals_owner_select_all on public.professionals for select to authenticated
  using (public.is_org_owner(org_id));
create policy professionals_owner_write on public.professionals for all to authenticated
  using (public.is_org_owner(org_id) and public.org_can_write(org_id))
  with check (public.is_org_owner(org_id) and public.org_can_write(org_id));

-- Storage privado para stories: {org_id}/{user_id}/{uuid}
create policy story_media_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'story-media'
    and (storage.foldername(name))[2] = auth.uid()::text
    and public.can_access_stories(((storage.foldername(name))[1])::uuid)
  );

create policy story_media_select on storage.objects for select to authenticated
  using (
    bucket_id = 'story-media'
    and public.can_access_stories(((storage.foldername(name))[1])::uuid)
  );
