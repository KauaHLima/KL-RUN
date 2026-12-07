---
description: Prepara release com verificações, revisão de migrations, CHANGELOG/README, checklist de deploy e plano de rollback.
---

# /release

1. **Verificações de qualidade:** Rodar `type-check`, `lint` e testes unitários. Para `build` (processo pesado), **informar o comando e aguardar o usuário executar** somente quando ele pedir.
2. **Migrations pendentes:** Listar arquivos em `supabase/migrations/` ainda não aplicados no alvo, conferir reversibilidade, RLS e ausência de comandos destrutivos não aprovados (`DROP`, `TRUNCATE`, `DELETE` sem `WHERE`).
3. **Documentação da versão:** Atualizar `CHANGELOG.md` (agrupado por tipo de mudança) e revisar `README.md` e `.env.example` (sem valores reais) para refletir novas variáveis ou comandos.
4. **Checklist de deploy:**
   - Variáveis de ambiente e cabeçalhos/CSP conferidos.
   - `MINORS_ENABLED=false` preservado (enquanto MVP).
   - Sem integrações reais ativadas sem pedido explícito.
   - Branch pronta para PR (nunca push direto na branch principal).
5. **Plano de rollback:** Documentar passos objetivos para reverter código (revert do PR/tag) e banco (script/estratégia de reversão segura da migration, sem reset).
6. **Fechamento:** Atualizar `docs/progresso.md` e responder no protocolo final (máx. 15 linhas).
