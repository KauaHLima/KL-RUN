-- Bloco 10: Tabela subscriptions (cobrança recorrente Asaas)
-- Aplicar somente no projeto Supabase de desenvolvimento após confirmação.

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null unique references public.organizations(id) on delete cascade,
  plan text not null check (plan in ('trial', 'starter', 'pro')),
  billing_cycle text not null default 'monthly' check (billing_cycle in ('monthly', 'yearly')),
  payment_method text not null default 'pix'
    check (payment_method in ('boleto', 'pix', 'credit_card', 'pix_automatic')),
  status text not null default 'trial'
    check (status in ('trial', 'active', 'past_due', 'read_only', 'canceled')),
  asaas_customer_id text,
  asaas_subscription_id text unique,
  current_period_end timestamptz,
  grace_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists subscriptions_org_idx on public.subscriptions (org_id);
create index if not exists subscriptions_status_grace_idx
  on public.subscriptions (status, grace_until) where status = 'past_due';

alter table public.subscriptions enable row level security;

-- Apenas owner da própria assessoria lê; escrita exclusiva via servidor/webhook (service_role)
create policy subscriptions_owner_select on public.subscriptions for select to authenticated
  using (public.is_org_owner(org_id));
