# Cadência

SaaS multi-assessoria de corrida (app único, PWA mobile-first em pt-BR).

## Requisitos
- Node.js 24+ e npm 11+
- Projeto Supabase de desenvolvimento na nuvem (sem Docker nem Supabase local)

## Setup
```powershell
npm install
Copy-Item .env.example .env.local
# Preencha as credenciais do Supabase de desenvolvimento em .env.local
```

## Variáveis de ambiente
Veja `.env.example` (nunca commitar `.env*`):
- `NEXT_PUBLIC_APP_URL`: URL base da aplicação (ex.: `http://localhost:3000`)
- `NEXT_PUBLIC_SUPABASE_URL`: URL do projeto Supabase de dev
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: chave pública anon do Supabase de dev
- `SUPABASE_SERVICE_ROLE_KEY`: chave server-only (nunca expor no cliente)
- `MINORS_ENABLED`: manter `false` no MVP (bloqueio de menores de 18 anos)

## Scripts
- `npm run dev` — inicia o servidor de desenvolvimento (rodar um processo pesado por vez)
- `npm run build` — build de produção
- `npm run type-check` — verificação TypeScript (`strict` + `noUncheckedIndexedAccess`)
- `npm run lint` — ESLint (inclui isolamento de `src/domain`)
- `npm run test` / `npm run test:coverage` — Vitest (cobertura mínima 80% em `src/domain`)
- `npm run format:check` — verifica formatação Prettier
