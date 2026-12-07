# ADR 002 — App Único e Restrição de 8 GB RAM
Status: Substituída por ADR 005 (Fase 8) | Data: 2026-12-07
Decisão: Repositório de aplicação única (sem monorepo), sem Docker/Supabase local, sem Storybook/bundlers extras e sem E2E local.
Motivo: Notebook de desenvolvimento possui 8 GB de RAM; containers e processos concorrentes causam travamento e degradam o ciclo de desenvolvimento.
Consequência: Fronteiras entre `src/domain` e `src/modules` garantidas por lint, banco sempre no Supabase de dev na nuvem e processos pesados rodados um por vez pelo usuário.
