---
name: training-domain
description: Use ao implementar ou alterar zonas de ritmo, treinos estruturados, estados de treino, métricas de corrida, vínculo atividade-treino ou recordes (best_efforts) em src/domain.
---

# Domínio de Treino (`src/domain`)

> [!IMPORTANT]
> **Validação técnica:** fórmulas de cálculo de zonas de ritmo (ex.: VDOT, limiar, percentuais) exigem validação explícita de um treinador antes de irem para produção.

## Regras obrigatórias
- **Pureza:** todo código de regra vive em `src/domain` (puro, sem imports de Next.js, Supabase ou outras pastas de `src`).
- **Unidades:** distância em metros (`int`), tempo em segundos (`int`), ritmo em `s/km` (`int`). Nunca usar `float` para tempo ou pace.
- **Zonas versionadas e congeladas:** `pace_zone_sets` é append-only. Ao publicar um treino, gravar `pace_zone_set_id` congelando as zonas daquela prescrição; edições futuras de zona não alteram treinos já publicados.
- **Treino estruturado (JSON v1 — `docs/briefing.md`, seção 7.2):** validar com schema Zod versionado (`version: 1`, `steps[]` com `warmup`/`work`/`recovery`/`cooldown`/`repeat`, `drills[]`). Compatível com adaptador `WorkoutPublisher` (Fase 6).
- **Totais calculados:** distância total e duração estimada/total são sempre derivadas dos `steps` no domínio, nunca digitadas manualmente.
- **Estados e transições:** `draft -> published -> completed | partial | skipped | canceled`. Transições inválidas retornam erro tipado de domínio.
- **Fuso do atleta:** o estado `skipped` ("pulado") é derivado sob demanda comparando a data agendada com a data local no fuso do atleta (`profiles.timezone`), nunca via job à meia-noite UTC.
- **Vínculo atividade-treino:** vincular atividade executada ao treino planejado por `athlete_id` + data local no fuso do atleta (ou escolha explícita), registrando aderência sem sobrescrever o prescrito.
- **Recordes (`best_efforts`):** extrair melhores parciais por distância padrão (ex.: 1 km, 5 km, 10 km, 21,1 km, 42,2 km) apenas de atividades válidas, preservando evidência (`activity_id`, tempo em `s`, data).

## Casos de borda obrigatórios nos testes
- Treino com `repeat` aninhado ou `times = 0`/`1`, e passos apenas por tempo vs. apenas por distância.
- Atleta em fuso negativo (ex.: `America/Sao_Paulo`, `America/Manaus`) às 23:30 local (já dia seguinte em UTC) não marcado como `skipped`.
- Mudança de horário de verão ou fuso alterado no perfil sem corromper treinos passados.
- Publicação que congela `pace_zone_set_id` vs. criação posterior de nova versão de zonas.
- Vínculo de atividade com 0 m, duração 0 s, ou duas atividades no mesmo dia.

## Checklist
- [ ] Zero imports externos em `src/domain`.
- [ ] Totais calculados a partir de `steps`; `pace_zone_set_id` congelado na publicação.
- [ ] Estado `skipped` derivado no fuso do atleta (sem cron meia-noite UTC).
- [ ] Schema Zod versionado (`version: 1`) cobre o JSON da seção 7.2.
- [ ] Testes unitários cobrem todos os casos de borda listados.

## Exemplo curto
```ts
// src/domain/workout/totals.ts (puro, inteiros)
export type WorkoutStep =
  | { kind: 'warmup' | 'work' | 'recovery' | 'cooldown'; distanceM?: number; durationS?: number; zone: number }
  | { kind: 'repeat'; times: number; steps: WorkoutStep[] };

export function sumPlannedDistanceM(steps: readonly WorkoutStep[]): number {
  return steps.reduce((acc, s) => {
    if (s.kind === 'repeat') return acc + s.times * sumPlannedDistanceM(s.steps);
    return acc + (s.distanceM ?? 0);
  }, 0);
}
```
