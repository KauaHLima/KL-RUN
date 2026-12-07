---
name: privacy-health-minors
description: Use ao tocar anamnese, dados de saúde, consentimentos, rotas GPS, exportação ou exclusão de dados, cadastro de atletas, cupons, diretório ou regra de menores de 18 anos.
---

# Privacidade, Saúde e Menores (LGPD)

## Regras obrigatórias
- **Dado sensível (LGPD art. 11):** anamnese e dados de saúde nunca têm `SELECT` direto pelo cliente. Toda leitura passa por RPC ou Server Action que grava em `audit_logs` na mesma transação.
- **Consentimento destacado:** `consents.purpose = 'health_data'` deve ser coletado de forma específica e separada dos Termos de Uso/Política de Privacidade.
- **Revogação imediata:** ao preencher `consents.revoked_at`, o acesso do treinador/staff aos dados de saúde do atleta é cortado imediatamente no banco (RLS/RPC) e no servidor.
- **Privacidade de rotas GPS:** armazenar arquivos/polilinhas em bucket privado, servir apenas via URL assinada de curta duração e aplicar o corte de início e fim (`profiles.privacy_radius_m`) no backend **antes** de persistir.
- **Direitos do titular:** prover fluxo de exportação dos próprios dados e exclusão/anonimização de conta respeitando obrigações legais. Mesmo com assessoria em `read_only`, o atleta mantém leitura e exportação.
- **Isolamento comercial:** cupons, diretório de assessorias e parceiros nunca recebem dados de saúde nem dados pessoais do atleta.
- **Menores de 18 anos (MVP):** manter `MINORS_ENABLED=false`. Bloquear cadastro no servidor e no domínio pela data de nascimento (`age < 18` na data local).
- **O que NÃO construir antes da Fase 6:** não criar tabelas, telas, convites ou fluxos de responsável legal (RF-25 a RF-30) até decisão explícita.
- **Zero PII em logs:** nunca registrar em log anamnese, dados de saúde, coordenadas/rotas, telefone ou documentos.

## Checklist
- [ ] Leitura de saúde/anamnese grava `audit_logs` na mesma transação.
- [ ] Acesso do treinador valida `consents.purpose = 'health_data'` e `revoked_at is null`.
- [ ] Corte de `privacy_radius_m` aplicado no backend antes de gravar rota; bucket privado + URL assinada curta.
- [ ] Cadastro bloqueia menores de 18 anos (`MINORS_ENABLED=false`); nada de RF-25..RF-30 construído.
- [ ] Exportação e exclusão preservam direitos do atleta (inclusive em `read_only`).
- [ ] Cupons, diretório e parceiros sem acesso a dados de saúde ou PII do atleta.

## Exemplo curto
```ts
// Verificação de maioridade no domínio (src/domain/privacy/age.ts)
export function isAdultAtDate(birthDateIso: string, todayIso: string): boolean {
  const [by, bm, bd] = birthDateIso.split('-').map(Number);
  const [ty, tm, td] = todayIso.split('-').map(Number);
  if (!by || !bm || !bd || !ty || !tm || !td) return false;
  const age = ty - by - (tm < bm || (tm === bm && td < bd) ? 1 : 0);
  return age >= 18;
}
```
