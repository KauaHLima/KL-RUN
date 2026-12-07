---
description: Cria um novo módulo end-to-end seguindo as regras, skills e ordem segura do KL Running.
---

# /novo-modulo `<nome>`

1. **Contexto:** Ler `docs/progresso.md`, as regras em `.agent/rules/` e apenas as skills relevantes em `.agent/skills/` (e somente as seções citadas de `docs/briefing.md`).
2. **Plano (máx. 10 linhas):** Apresentar arquivos a criar/alterar, riscos e testes planejados para o módulo `<nome>` e **aguardar aprovação** antes de editar.
3. **Banco primeiro:** Criar migration versionada em `supabase/migrations/` com `org_id`, índices, constraints, RLS ativado e políticas por operação/papel + testes de RLS por papel.
4. **Domínio puro:** Implementar regras em `src/domain/<nome>/` (sem imports de Next.js/Supabase/outras pastas de `src`) com testes unitários cobrindo casos de borda.
5. **Serviço e borda:** Implementar `src/modules/<nome>/service.ts`, Server Actions finas com Zod e ports/drivers simulados para integrações externas.
6. **UI pt-BR:** Implementar telas/componentes usando tokens do projeto, textos em `src/messages/pt-BR.json` e estados obrigatórios de `loading`, `empty` e `error`.
7. **Verificação:** Executar `type-check`, `lint` e testes unitários (sem iniciar dev server, build ou E2E por conta própria).
8. **Fechamento:** Atualizar `docs/progresso.md` (até 8 linhas) e responder no protocolo final (máx. 15 linhas, 5 itens).
