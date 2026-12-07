# Cadência — Especificação técnica v2 (fonte da verdade)

> Consolida o documento de engenharia de 06/12/2026 com as correções revisadas pelo Gemini. **Para o agente: leia só a seção pedida em cada bloco** (use busca ou intervalo de linhas, nunca o arquivo inteiro). Nome provisório: Cadência. Itens marcados **[v2]** vieram da revisão.

## 1. Decisões e escopo

- **Público:** assessorias de corrida (multi-assessoria). Treinador solo = assessoria com 1 pessoa. A assessoria paga; o atleta usa dentro do plano dela.
- **Menores de idade:** o produto final aceita, mas **no MVP o cadastro de menores de 18 anos é bloqueado** pela data de nascimento. O fluxo completo (responsável, painel, configurações protetivas) entra só após o beta e a revisão jurídica. Chave de funcionalidade: `MINORS_ENABLED=false`. **[v2]**
- **Stack:** TypeScript (strict) ponta a ponta. Next.js 16.5 (App Router), Tailwind, shadcn/ui, Supabase (Postgres, Auth, Storage, Realtime), Zod, TanStack Query, Vitest. Playwright **somente no CI**.
- **PWA primeiro**; app nativo (Expo) só depois, se houver demanda.
- **Fontes de dados de treino:** manual, upload FIT/GPX e, na Fase 6, Garmin (exige aprovação). Strava fica fora do MVP.
- **Fora do MVP:** GPS no app, IA, marketplace, chat completo, app nativo, Strava, stories, stickers, cupons, diretório de profissionais.
- **Estrutura de código: app único** (o ambiente de desenvolvimento tem 8 GB de RAM). Monorepo só quando surgir o app nativo. As fronteiras `src/domain` e `src/integrations` permitem extrair pacotes depois sem reescrever.

## 2. Requisitos

Prioridade: **M** = MVP, **S** = logo depois, **C** = pode esperar. Os itens RF-25 a RF-30 só são construídos na Fase 6 (ver seção 9.3).

### 2.1 Funcionais

| ID | Requisito | P |
|---|---|---|
| RF-01 | Login por e-mail e senha e por link mágico | M |
| RF-02 | Treinador convida atletas por link ou código; atleta aceita termos e consentimentos | M |
| RF-03 | Anamnese versionada, editável pelo atleta | M |
| RF-04 | Provas-alvo com contagem regressiva | M |
| RF-05 | Teste de nível (ex.: 3 km) com histórico de evolução | M |
| RF-06 | Zonas de ritmo por atleta (Z1 a Z5), calculadas de um teste, ajustáveis pelo treinador, versionadas | M |
| RF-07 | Planilha em semanas e meses: criar, duplicar, copiar para outro atleta, modelos | M |
| RF-08 | Editor de treino estruturado (aquecimento, blocos com repetições, recuperação, desaquecimento) com zona e meta por bloco | M |
| RF-09 | Atleta vê treino do dia, semana e mês | M |
| RF-10 | Registro da corrida: manual e upload FIT/GPX | M |
| RF-11 | Mapa da rota e métricas (distância, tempo, ritmo, FC, elevação) | M |
| RF-12 | Vínculo atividade-treino sugerido (mesmo dia) e confirmado pelo atleta | M |
| RF-13 | Feedback do atleta (sensação 1 a 6, esforço 1 a 10, texto, foto) e resposta do treinador | M |
| RF-14 | Notificações push e in-app | M |
| RF-15 | Painel do treinador: atletas, adesão da semana, feedbacks pendentes, alertas | M |
| RF-16 | Home do atleta: próximo treino, progresso semanal, próxima prova | M |
| RF-17 | Recordes pessoais (5K, 10K, meia, maratona) | S |
| RF-18 | Garmin: receber atividades e enviar treinos ao relógio | S |
| RF-19 | Cobrança de assinatura da assessoria (Asaas) | S |
| RF-20 | Stories da comunidade (expiram em 24 h) | C |
| RF-21 | Stickers de compartilhamento para Instagram | C |
| RF-22 | Cupons e diretório de profissionais (sem dados de saúde) | C |
| RF-23 | Strava (só leitura, só para o próprio atleta, conforme termos vigentes) | C |
| RF-24 | Exportar e excluir os próprios dados (LGPD) | M |
| RF-25 | Conta de menor privada por padrão; só o responsável altera | Fase 6 |
| RF-26 | Vínculo menor–responsável e consentimento do responsável antes de qualquer coleta | Fase 6 |
| RF-27 | Painel do responsável (ver treinos e feedbacks, revogar consentimento, excluir conta) | Fase 6 |
| RF-28 | Aferição de idade (data de nascimento e sinal do sistema, se existir); bloqueio de menor sem responsável | M (bloqueio) / Fase 6 (fluxo) |
| RF-29 | Termos e consentimentos em linguagem simples para adolescente e responsável | Fase 6 |
| RF-30 | Sem mensagens diretas entre atletas; menor só interage com treinador e responsável; canal de denúncia | Fase 6 |

### 2.2 Não funcionais

- **RNF-01** Isolamento total entre assessorias (RLS), testado automaticamente.
- **RNF-02** Dados de saúde só para o atleta e o treinador vinculado, com auditoria de leitura.
- **RNF-03** Mobile-first a partir de 360 px; treino do dia abre em menos de 2 s em 4G.
- **RNF-04** Disponibilidade 99,5%, backups diários e restauração testada.
- **RNF-05** WCAG 2.2 AA nas telas principais.
- **RNF-06** Interface pt-BR, textos em arquivo de mensagens.
- **RNF-07** Datas em UTC no banco e fuso do atleta na apresentação; distância em metros, tempo em segundos, ritmo em s/km inteiros.
- **RNF-08** Logs estruturados sem dados pessoais; segredos só em variáveis de ambiente.
- **RNF-09** Cobertura mínima de 80% no código de domínio.

### 2.3 Regras de negócio

- **RN-01** Um atleta pertence a uma assessoria e tem um treinador responsável por vez; histórico de trocas preservado.
- **RN-02** Zonas de ritmo são versionadas e **append-only**. Mudar zonas não altera treinos já publicados.
- **RN-03** Estados do treino: `planned → done | partial | skipped`. Só o atleta marca como concluído; o treinador pode ajustar.
- **RN-04** Atividade importada nunca duplica (origem + id externo; hash do arquivo por atleta).
- **RN-05** Revogar o consentimento tira do treinador o acesso à anamnese e aos dados de saúde.
- **RN-06** Cupons e diretório nunca recebem dados do atleta.
- **RN-07** Assessoria inadimplente entra em `read_only` após carência: o staff perde a escrita, mas **o atleta mantém leitura e exportação dos próprios dados**. **[v2]**
- **RN-08** Para menores: sem cupons, parceiros ou rastreadores de marketing.
- **RN-09** Para menores: sem punir quebra de sequência, sem ranking público, sem notificação noturna.
- **RN-10** Nenhum dado de menor é coletado sem consentimento de responsável verificado.

## 3. Estrutura de pastas (app único)

```
cadencia/
├─ src/
│  ├─ app/                 # rotas
│  │  ├─ (public)/         # login, convite
│  │  ├─ (athlete)/        # hoje, semana, treino, registro, progresso
│  │  ├─ (coach)/          # atletas, planilhas, editor, feedbacks
│  │  ├─ (admin)/          # assessoria, cobrança
│  │  └─ api/webhooks/     # garmin, asaas
│  ├─ domain/              # regras puras: zones, workouts, metrics, activities
│  ├─ modules/<area>/      # service.ts (aplicação), actions.ts (Server Actions finas), ui/
│  ├─ integrations/        # ports + adapters + drivers simulados
│  ├─ lib/                 # clientes Supabase, env (Zod), logger, errors
│  ├─ components/          # ui (shadcn) e compartilhados
│  └─ messages/pt-BR.json
├─ supabase/               # migrations, seed.sql, tests (RLS)
├─ tests/e2e/              # Playwright (roda só no CI)
├─ docs/                   # briefing.md, adr/, lgpd/, progresso.md
├─ public/                 # manifest, ícones, service worker
└─ .github/workflows/ci.yml
```

**Regra de dependência:** `src/domain` não importa de nenhuma outra pasta de `src` (regra de lint). `modules` importa de `domain`, `integrations` e `lib`. `app` importa de `modules`.

## 4. Arquitetura e princípios

- **Domínio puro** em `src/domain`: zonas, validação de treino, métricas, estados. Sem Next.js e sem banco.
- **Serviços de aplicação** em `modules/*/service.ts`. Server Actions só validam entrada e chamam o serviço, o que permite expor REST/tRPC ao app nativo depois. **[v2]**
- **Ports e adapters** para integrações (`ActivityProvider`, `WorkoutPublisher`, `BillingProvider`, `PushProvider`), com drivers simulados no desenvolvimento.
- **Autorização em duas camadas:** servidor e RLS. Negar por padrão.
- **Webhooks idempotentes:** gravar `event_id` e ignorar repetidos.
- **Ingestão assíncrona de arquivos FIT/GPX:** o navegador envia direto ao Supabase Storage por *signed upload URL* (evita limite de payload e timeout), e um job faz o parsing, extrai `best_efforts`, aplica o corte de privacidade de início/fim da rota (`profiles.privacy_radius_m`) e grava o resumo e o GeoJSON simplificado em `activities`. **Validar os limites de tempo e memória da Edge Function; fallback: Route Handler com `maxDuration`.** **[v2]**
- **Auditoria transacional de leitura (RNF-02):** o cliente não faz SELECT direto em `anamneses`. A leitura vai por Server Action ou função RPC que grava em `audit_logs` e devolve os dados na mesma transação. A RPC verifica `auth.uid()` e o consentimento ativo dentro dela. **[v2]**
- **Leitura offline no PWA:** cache da semana atual (service worker + persistência do TanStack Query em IndexedDB). **[v2]**
- **Arquivos privados:** FIT/GPX e fotos em bucket privado com URL assinada de curta duração. Rota de corrida revela a casa do atleta.
- **Tokens de integração** criptografados em repouso; `service_role` só no servidor.

## 5. Modelo de dados (PostgreSQL) **[v2]**

```sql
create extension if not exists btree_gist;

create type org_role as enum ('owner','coach','athlete');
create type workout_type as enum ('easy','regenerative','fartlek','interval','tempo','long','race','strength','rest');
create type workout_status as enum ('planned','done','partial','skipped');
create type activity_source as enum ('manual','fit_upload','garmin','strava');

create table organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  plan text not null default 'trial',
  billing_status text not null default 'trial', -- trial, active, past_due, read_only
  created_at timestamptz not null default now()
);

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text,
  birth_date date,
  privacy_radius_m int not null default 300,
  timezone text not null default 'America/Sao_Paulo',
  created_at timestamptz not null default now()
);

create table memberships (
  org_id uuid not null references organizations(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  role org_role not null,
  status text not null default 'active',
  primary key (org_id, user_id)
);

create table coach_athletes (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  coach_id uuid not null references profiles(id),
  athlete_id uuid not null references profiles(id),
  started_at date not null default current_date,
  ended_at date,
  -- um treinador responsável por vez, por atleta e por assessoria
  exclude using gist (org_id with =, athlete_id with =, daterange(started_at, ended_at, '[)') with &&)
);

create table consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  org_id uuid not null references organizations(id),
  purpose text not null,             -- health_data, terms, marketing
  version text not null,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz
);

create table anamneses (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  athlete_id uuid not null references profiles(id) on delete cascade,
  version int not null,
  answers jsonb not null,            -- validado por Zod
  created_at timestamptz not null default now(),
  unique (org_id, athlete_id, version)
);

create table goals (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  athlete_id uuid not null references profiles(id) on delete cascade,
  name text not null,
  race_date date not null,
  distance_m int not null,
  target_time_s int
);

create table fitness_tests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  athlete_id uuid not null references profiles(id) on delete cascade,
  kind text not null default '3k',
  tested_on date not null,
  distance_m int not null,
  duration_s int not null,
  source activity_source not null default 'manual'
);

create table pace_zone_sets (        -- append-only: sem UPDATE
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  athlete_id uuid not null references profiles(id) on delete cascade,
  valid_from date not null,
  method text not null,              -- vdot, time_trial, manual
  test_id uuid references fitness_tests(id),
  zones jsonb not null,              -- [{"z":1,"min_s_km":375,"max_s_km":405}, ...]
  unique (org_id, athlete_id, valid_from)
);

create table training_plans (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  athlete_id uuid references profiles(id) on delete cascade,  -- null = modelo
  coach_id uuid not null references profiles(id),
  name text not null,
  starts_on date not null,
  ends_on date not null,
  is_template boolean not null default false,
  status text not null default 'draft'
);

create table plan_weeks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  plan_id uuid not null references training_plans(id) on delete cascade,
  week_index int not null,
  starts_on date not null,
  focus text,
  unique (plan_id, week_index)
);

create table workouts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  plan_id uuid not null references training_plans(id) on delete cascade,
  week_id uuid references plan_weeks(id) on delete cascade,
  athlete_id uuid references profiles(id) on delete cascade,
  pace_zone_set_id uuid references pace_zone_sets(id),  -- congelado na publicação
  scheduled_on date not null,
  type workout_type not null,
  title text not null,
  structure jsonb not null,          -- seção 7.2
  planned_distance_m int,
  planned_duration_s int,
  status workout_status not null default 'planned',
  coach_notes text
);
create index on workouts (athlete_id, scheduled_on);

create table activities (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  athlete_id uuid not null references profiles(id) on delete cascade,
  workout_id uuid references workouts(id) on delete set null,
  source activity_source not null,
  external_id text,
  file_hash text,                    -- SHA-256 do arquivo original
  best_efforts jsonb,                -- melhores esforços contínuos extraídos no parsing
  started_at timestamptz not null,
  distance_m int not null,
  duration_s int not null,
  avg_pace_s_km int,
  avg_hr smallint,
  elevation_gain_m int,
  route_geojson jsonb,               -- rota simplificada, já com corte de privacidade
  raw_file_path text,                -- FIT/GPX no Storage (bucket privado)
  unique (source, external_id)
);
create index on activities (athlete_id, started_at desc);
create unique index on activities (athlete_id, file_hash) where file_hash is not null;

create table workout_feedbacks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  workout_id uuid not null references workouts(id) on delete cascade,
  athlete_id uuid not null references profiles(id) on delete cascade,
  feeling smallint not null check (feeling between 1 and 6),
  rpe smallint check (rpe between 1 and 10),
  note text,
  created_at timestamptz not null default now()
);

create table coach_replies (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  feedback_id uuid not null references workout_feedbacks(id) on delete cascade,
  coach_id uuid not null references profiles(id),
  body text not null,
  created_at timestamptz not null default now()
);

create table invitations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  email text,
  role org_role not null,
  token_hash text not null unique,   -- nunca guardar o token em texto puro
  invited_by uuid not null references profiles(id),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create table content_reports (       -- usado a partir da Fase 6
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  reporter_id uuid not null references profiles(id),
  target_type text not null,
  target_id uuid not null,
  reason text not null,
  status text not null default 'open',
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create table integrations (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references profiles(id) on delete cascade,
  provider text not null,            -- garmin, strava
  external_user_id text not null,
  tokens_encrypted bytea not null,   -- nunca em texto puro
  status text not null default 'active',
  unique (provider, external_user_id)
);

create table webhook_events (
  provider text not null,
  event_id text not null,
  received_at timestamptz not null default now(),
  primary key (provider, event_id)   -- idempotência
);

create table audit_logs (
  id bigint generated always as identity primary key,
  org_id uuid,
  actor_id uuid,
  action text not null,              -- read_anamnesis, export_data, ...
  entity text not null,
  entity_id uuid,
  ip inet,
  created_at timestamptz not null default now()
);
```

**Fase posterior** (mesmo padrão, com `org_id` e RLS): `personal_records`, `posts`, `post_reactions`, `partners`, `professionals`, `notifications`, `push_subscriptions`, `subscriptions`.

**Append-only em `pace_zone_sets`:** não criar política de UPDATE nem DELETE, e revogar esses privilégios do papel da aplicação.

## 6. RLS **[v2]**

Toda tabela nasce com RLS ativado e política explícita (negar por padrão). Funções auxiliares, todas com `security definer` e `search_path` fixo:

```sql
create function is_coach_of(p_org_id uuid, p_athlete_id uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from coach_athletes ca
    join memberships m on m.org_id = ca.org_id and m.user_id = ca.coach_id
    where ca.org_id = p_org_id and ca.athlete_id = p_athlete_id
      and ca.coach_id = auth.uid() and ca.ended_at is null and m.status = 'active'
  );
$$;

create function is_org_owner(p_org_id uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from memberships
    where org_id = p_org_id and user_id = auth.uid() and role = 'owner' and status = 'active'
  );
$$;

create function is_org_staff(p_org_id uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from memberships
    where org_id = p_org_id and user_id = auth.uid() and role in ('owner','coach') and status = 'active'
  );
$$;

create function org_can_write(p_org_id uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from organizations
    where id = p_org_id and billing_status in ('trial','active','past_due')
  );
$$;
```

Políticas de `workouts` (modelo para as demais tabelas de dados do atleta):

```sql
alter table workouts enable row level security;

create policy workouts_athlete_read on workouts for select
  using (athlete_id = auth.uid());
create policy workouts_coach_read on workouts for select
  using (is_coach_of(org_id, athlete_id));
create policy workouts_coach_write on workouts for all
  using (is_coach_of(org_id, athlete_id) and org_can_write(org_id))
  with check (is_coach_of(org_id, athlete_id) and org_can_write(org_id));
create policy workouts_template_read on workouts for select
  using (athlete_id is null and is_org_staff(org_id));
create policy workouts_template_write on workouts for all
  using (athlete_id is null and is_org_staff(org_id) and org_can_write(org_id))
  with check (athlete_id is null and is_org_staff(org_id) and org_can_write(org_id));
create policy workouts_owner_select on workouts for select
  using (is_org_owner(org_id));
create policy workouts_owner_write on workouts for all
  using (is_org_owner(org_id) and org_can_write(org_id))
  with check (is_org_owner(org_id) and org_can_write(org_id));
```

**Regras adicionais:**
- `anamneses` e `workout_feedbacks`: a política do treinador só vale com consentimento ativo (`consents` com `purpose = 'health_data'` e `revoked_at is null`) (RN-05).
- `anamneses`: sem SELECT direto pelo cliente; leitura só por RPC/Server Action com auditoria (seção 4).
- Aplicar `org_can_write` em **toda** escrita do staff. O atleta mantém leitura e exportação mesmo em `read_only` (RN-07).
- Escrever testes de RLS por papel (atleta, treinador vinculado, treinador de outro atleta, dono, usuário de outra assessoria).

## 7. Domínio de treino

### 7.1 Zonas de ritmo

1. O treinador registra um teste (ex.: 3 km em 15:05).
2. O sistema sugere uma tabela de zonas por um método (`vdot`, `time_trial` ou `manual`), via interface `ZoneCalculator`.
3. O treinador ajusta e confirma, criando uma nova linha em `pace_zone_sets` com `valid_from`.
4. Ao **publicar** um treino, grava-se `pace_zone_set_id` vigente na data do treino. Treinos publicados ficam congelados (RN-02).

Validar as fórmulas com um treinador real antes de lançar.

### 7.2 Treino estruturado (JSON, schema Zod versionado)

```json
{
  "version": 1,
  "steps": [
    { "kind": "warmup", "label": "Aquecimento", "distance_m": 2000, "zone": 1 },
    { "kind": "repeat", "times": 8, "steps": [
      { "kind": "work", "distance_m": 800, "zone": 4 },
      { "kind": "recovery", "duration_s": 120, "zone": 1 }
    ]},
    { "kind": "cooldown", "label": "Desaquecimento", "distance_m": 1000, "zone": 1 }
  ],
  "drills": ["mobilidade articular", "educativos"]
}
```

- Distância e duração totais são **calculadas**, nunca digitadas.
- O mesmo JSON vira o formato da Garmin Training API (Fase 6) por um adaptador `WorkoutPublisher`.

### 7.3 Estados do treino

`planned → done` (atividade registrada), `planned → partial` (atividade menor que o planejado), `planned → skipped` (o dia passou sem atividade; reversível pelo atleta). O vínculo atividade-treino é sugerido (mesmo dia, distância compatível) e confirmado pelo atleta.

**Fuso horário [v2]:** não rodar `pg_cron` à meia-noite UTC (marcaria treinos como não realizados às 21h no Brasil). Derivar `skipped` na leitura, usando o fuso do atleta, ou usar job horário com `now() at time zone profiles.timezone` e margem de segurança.

### 7.4 Métricas

Volume semanal e mensal, ritmo médio, tempo por zona (quando houver dados), aderência (concluídos ÷ planejados), recordes por distância padrão a partir de `activities.best_efforts` (extraídos no parsing, sem reprocessar arquivos) e evolução em testes repetidos. Carga avançada (ACWR, TSS) fica fora.

## 8. API e contratos

Server Actions finas chamando `modules/*/service.ts`. Route Handlers para webhooks. Toda entrada validada por Zod; saída com tipos derivados.

- Erros tipados: `ValidationError`, `ForbiddenError`, `NotFoundError`, `ConflictError`. Mensagens pt-BR para o usuário, códigos estáveis para logs.
- Grupos: auth e convites, atletas, anamnese (via RPC com auditoria), testes e zonas, planilhas, treinos, atividades (signed upload URL e parsing assíncrono), feedback, progresso, privacidade (exportar e excluir), webhooks (`/api/webhooks/garmin`, `/api/webhooks/asaas`, com assinatura verificada e idempotência).

## 9. Segurança, LGPD e menores

### 9.1 Segurança
RLS em todas as tabelas com testes automáticos; rate limiting em rotas públicas e convites; verificação de assinatura em webhooks; cabeçalhos de segurança e CSP; dependências auditadas no CI; aplicar o lote de segurança do Next.js previsto para 15/12/2026 assim que sair.

### 9.2 LGPD
Dado de saúde é sensível: consentimento específico e destacado para a anamnese, separado dos termos gerais, registrado em `consents`. Definir controlador (em geral a assessoria) e operador (a plataforma) em contrato. RIPD quando houver escala. Direitos do titular dentro do app (RF-24). Cupons e diretório nunca recebem dados de saúde. IA sobre dados do atleta é nova finalidade, com novo consentimento. Confirmar tudo com um advogado antes de lançar.

### 9.3 Menores de idade (ECA Digital, Lei 15.211/2025, em vigor desde 17/03/2026)
O produto aceita menores, então trate-o como direcionado a eles. **No MVP:** bloquear o cadastro de menores de 18 anos pela data de nascimento (RF-28, parte do bloqueio). **Fase 6, após o beta e a revisão jurídica:** construir RF-25 a RF-30 (conta privada por padrão, vínculo ao responsável, painel do responsável, linguagem simples, sem mensagens diretas, canal de denúncia) e RN-08 a RN-10.

**Verificação real do responsável [v2]:** definir um mecanismo proporcional para impedir autoaprovação pelo adolescente com e-mail secundário (validação presencial ou documental pela assessoria com termo assinado, ou verificação leve de CPF).

Modelo previsto para a Fase 6 (**não implementar no MVP**):

```sql
alter type org_role add value 'guardian';
alter table consents add column granted_by uuid references profiles(id);

create table guardianships (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id),
  minor_id uuid not null references profiles(id) on delete cascade,
  guardian_id uuid not null references profiles(id) on delete cascade,
  relation text not null,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  unique (minor_id, guardian_id)
);

create table minor_settings (
  minor_id uuid primary key references profiles(id) on delete cascade,
  org_id uuid not null references organizations(id),
  profile_visibility text not null default 'private',
  stories_enabled boolean not null default false,
  coupons_enabled boolean not null default false,
  share_external boolean not null default false,
  updated_by uuid references profiles(id),
  updated_at timestamptz not null default now()
);

create function is_guardian_of(m uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from guardianships
    where minor_id = m and guardian_id = auth.uid() and verified_at is not null
  );
$$;
```

Regras com teste automatizado: o consentimento de menor exige `granted_by` de um responsável verificado; as políticas de anamnese, feedback e atividades ganham `is_guardian_of`; só o responsável altera `minor_settings`.

## 10. Qualidade e operação

- **Unitários** (Vitest) em `src/domain`: zonas, validação de treino, estados, métricas, recordes. Meta de 80%.
- **Integração** com banco real: RLS por papel, idempotência de webhooks, unicidade de atividades.
- **E2E** (Playwright) **apenas no CI**: convite e consentimento, treinador publica planilha, atleta vê e registra, feedback e resposta, upload de FIT.
- Dados de teste só fictícios. Nunca copiar dados reais.
- **CI** (GitHub Actions): instalar, type-check, lint, testes, build, auditoria de dependências, verificação de migrations. Ambientes: local, preview por PR e produção, cada um com projeto Supabase próprio.
- **Observabilidade:** Sentry, logs estruturados com id de requisição, alertas de falha em webhooks. Backups diários e teste de restauração antes do beta.

## 11. Cronograma (1 pessoa com o Antigravity; dobre em meio período)

| Fase | Semanas | Entregas | Marco |
|---|---|---|---|
| 0. Descoberta | 1 a 2 | Entrevistas com 5 a 10 treinadores; público confirmado; wireframes; contas; pedir acesso Garmin; verificar CNPJ; faixa etária e política de bloqueio de menores | Escopo aprovado |
| 1. Fundação | 3 a 4 | App único, CI, auth, multi-assessoria, RLS, convites, consentimentos, bloqueio de menores de 18 anos, shell PWA, design system | M1 |
| 2. Núcleo de treino | 5 a 7 | Testes e zonas, planilha, editor estruturado, modelos, calendário, treino do dia | Treinador publica planilha |
| 3. Execução | 8 a 9 | Registro manual, upload FIT/GPX, mapa, vínculo, feedback e resposta, push | M2 |
| 4. Progresso | 10 a 11 | Home do atleta, gráficos, recordes, evolução, provas, painel do treinador | Aderência visível |
| 5. Endurecimento e beta | 12 a 13 | LGPD, E2E, segurança, observabilidade, restauração de backup, beta com 1 assessoria (10 a 20 atletas) | M3 |
| 6. Integrações e menores | 14 a 17 | Garmin, cobrança Asaas, avaliação do Strava, fluxo completo de menores (condicionado ao beta e à revisão jurídica) | Primeiros pagantes |
| 7. Comunidade | 18 a 21 | Stories, stickers, cupons, diretório | Retenção |
| 8. Nativo (opcional) | 22 a 26 | App Expo e lojas | Loja |

Regra de ouro: não iniciar a Fase 6 antes de o beta provar que treinadores usam o básico.

## 12. Riscos

| Risco | Impacto | Mitigação |
|---|---|---|
| Strava restringir de novo | Perder fonte de dados | Não depender dele; manual e FIT/GPX como base |
| Garmin demorar ou negar | Sem envio de treino ao relógio | Pedir na Fase 0; manter FIT/GPX; plano B com agregador |
| Vazamento de dados de saúde | Sanção e perda de confiança | RLS testada, bucket privado, auditoria de leitura, backups, plano de resposta |
| Erro nas zonas de ritmo | Treino inadequado | Validar com treinador; zonas editáveis e confirmadas por humano |
| PWA com push fraco no iPhone | Menos engajamento | Tutorial de instalação; migrar para Expo se os dados pedirem |
| Escopo crescer | Atraso do MVP | Marcos com critério de saída; itens C só depois do beta |
| Dependência de uma pessoa | Atraso | Documentação, ADRs e CI desde o início |
| Pix Automático indisponível sem CNPJ antigo | Inadimplência | Começar com boleto, Pix ou cartão |
| Cliente não querer trocar o WhatsApp | Baixa adoção | Validar na Fase 0; facilitar importação |
| Descumprir ECA Digital ou LGPD com dados de menores | Sanção e perda de confiança | Bloquear menores no MVP; verificação real do responsável; avaliação de riscos documentada; revisão jurídica |
| Inadimplência da assessoria vs. direito de acesso do atleta (RN-07) | Atleta sem acesso aos próprios dados | `billing_status` aplicado no RLS bloqueia a escrita do staff em `read_only`, mantendo leitura e exportação do atleta sempre liberadas |
| Parsing de FIT estourar limite da Edge Function | Falha na importação | Validar limites; fallback em Route Handler com `maxDuration` |
