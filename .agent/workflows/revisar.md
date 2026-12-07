---
description: Revisa o diff atual como engenheiro sênior classificando achados em Bloqueante, Importante ou Sugestão.
---

# /revisar

1. **Inspecionar diff:** Obter o diff da branch atual em relação à branch base (saída limitada; ler arquivos apenas nas linhas alteradas).
2. **Auditar critérios sênior:**
   - **Correção e concorrência:** condições de corrida, idempotência, invariantes no banco, unidades inteiras e UTC/fuso do atleta.
   - **Segurança e dados:** RLS em toda tabela tocada, autorização no servidor, anti-IDOR (`org_id`), segredos/tokens expostos, PII/saúde em logs.
   - **Arquitetura e qualidade:** pureza de `src/domain`, Server Actions finas, Zod na entrada, cobertura de testes (incluindo regressão e bordas).
   - **UI e performance:** acessibilidade (WCAG 2.2 AA), estados `loading`/`empty`/`error`, `pt-BR`, queries N+1 e índices ausentes.
3. **Classificar cada achado** com caminho e linhas:
   - **Bloqueante:** impede merge (bug grave, falha de RLS/IDOR, vazamento de segredo/PII, violação de guardrail).
   - **Importante:** corrigir antes de concluir o bloco (teste crítico ausente, risco de concorrência, acessibilidade, performance).
   - **Sugestão:** melhoria opcional de clareza ou manutenção.
4. **Resumo final:** Indicar claramente se o diff está aprovado ou bloqueado e o que NÃO foi verificado.
