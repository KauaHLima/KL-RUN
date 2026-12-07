# ADR 001 — Stack do Cadência
Status: Aceita | Data: 2026-12-07
Decisão: Next.js 16.5 (App Router), TypeScript strict, Tailwind, shadcn/ui, Supabase na nuvem (Postgres/Auth/Storage/Realtime), Zod, TanStack Query e Vitest.
Motivo: Entrega rápida multi-tenant com RLS nativo no Postgres, validação forte de borda e baixo custo operacional sem infraestrutura local pesada.
Consequência: Acoplamento controlado ao ecossistema Next.js/Supabase; integrações externas ficam atrás de ports com drivers simulados e Playwright roda só no CI.
