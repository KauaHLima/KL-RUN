---
name: secure-by-default
description: Use ao criar ou alterar rotas HTTP, Server Actions, webhooks, convites, formulários ou cabeçalhos de segurança.
---

# Secure by Default

## Regras obrigatórias
- **Validação de borda:** toda entrada externa (forms, Server Actions, query params, webhooks) é validada com Zod; tipos derivados via `z.infer`.
- **Server Actions finas:** apenas autenticam, validam entrada com Zod e delegam para `modules/*/service.ts`.
- **Autorização no servidor + RLS:** verificar sessão, papel e pertencimento ao tenant no servidor além do RLS. Negar por padrão.
- **Anti-IDOR:** toda consulta/mutação por `id` deve filtrar explicitamente por `org_id` (ou `athlete_id` do usuário autenticado) — nunca confiar apenas no UUID recebido.
- **Rate limiting:** aplicar limite por IP/chave em convites, login, recuperação de senha e qualquer rota pública.
- **Webhooks seguros e idempotentes:** validar assinatura criptográfica (HMAC/header oficial em tempo constante) com raw body, rejeitar timestamps antigos e registrar `event_id` único para garantir idempotência.
- **Tokens de convite:** gerar token aleatório de alta entropia, enviar ao destinatário e armazenar no banco **somente o hash** (ex.: SHA-256), nunca o token em texto claro.
- **Cabeçalhos e CSP:** configurar `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY` e HSTS em produção.
- **Logs limpos e erros tipados:** logs estruturados apenas com IDs internos e códigos de erro; nunca logar PII, tokens, segredos, anamnese ou coordenadas. Mensagens ao usuário em `src/messages/pt-BR.json`.

## Checklist OWASP Top 10 (aplicado ao KL Running)
- [ ] **A01 Broken Access Control:** checagem de papel + `org_id` no servidor e RLS no banco (anti-IDOR).
- [ ] **A02 Cryptographic Failures:** segredos só em env, `service_role` só no servidor, token de convite apenas como hash.
- [ ] **A03 Injection:** queries parametrizadas (Supabase/SQL), Zod estrito, sem `dangerouslySetInnerHTML`.
- [ ] **A04 Insecure Design:** rate limit em convites/rotas públicas; operações críticas idempotentes.
- [ ] **A05 Security Misconfiguration:** CSP e headers de segurança ativos; sem stack trace exposto ao cliente.
- [ ] **A06 Vulnerable Components:** revisar manutenção e licença antes de instalar qualquer pacote.
- [ ] **A07 Auth Failures:** sessão validada no servidor; bloqueio de menores (`MINORS_ENABLED=false`).
- [ ] **A08 Integrity Failures:** verificação de assinatura em webhooks; JSON de treino validado por schema versionado.
- [ ] **A09 Logging Failures:** `audit_logs` em dados de saúde; logs estruturados sem PII.
- [ ] **A10 SSRF:** sem fetch para URLs fornecidas pelo usuário; integrações via ports.

## Exemplo curto
```ts
// src/modules/invites/actions.ts
'use server';
import { z } from 'zod';
import { createInvite } from './service';

const InviteInput = z.object({ orgId: z.string().uuid(), email: z.string().email(), role: z.enum(['coach', 'athlete']) });

export async function createInviteAction(raw: unknown) {
  const input = InviteInput.safeParse(raw);
  if (!input.success) return { ok: false as const, code: 'INVALID_INPUT' };
  return createInvite(input.data); // autoriza papel/orgId, aplica rate limit e grava só hash do token
}
```
