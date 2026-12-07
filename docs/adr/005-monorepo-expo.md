# ADR 005 — Monorepo Leve (pnpm workspaces) e App Nativo Expo SDK 58
Status: Aceita (substitui ADR 002 na Fase 8) | Data: 2026-12-07
Decisão: Migrar para monorepo leve com `packages/domain`, `packages/contracts`, `apps/web` e `apps/mobile` (Expo SDK 58), mantendo builds nativos exclusivamente na nuvem via EAS Build.
Motivo: Compartilhar regras puras (`@cadencia/domain`) e contratos Zod (`@cadencia/contracts`) entre web e iOS/Android sem duplicar lógica nem sobrecarregar o notebook de 8 GB RAM.
Consequência: App mobile consome Route Handlers REST `/api/v1/` autenticados por JWT do Supabase chamando os mesmos `modules/*/service.ts`; zero emulador ou compilação nativa local.
