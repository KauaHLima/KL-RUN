---
name: ui-quality-ptbr
description: Use ao criar ou alterar páginas, componentes de interface, layouts, formulários, tabelas ou formatação de métricas em pt-BR.
---

# Qualidade de UI e pt-BR

## Regras obrigatórias
- **Tokens de design:** usar exclusivamente os tokens do projeto (cores, tipografia, espaçamento, raios) definidos no tema; não inventar cores hex avulsas.
- **Três estados obrigatórios:** toda tela e bloco assíncrono deve tratar explicitamente `loading` (skeleton/indicador), `empty` (estado vazio claro com próxima ação) e `error` (mensagem pt-BR acionável e segura).
- **Acessibilidade (WCAG 2.2 AA):** contraste mínimo 4.5:1 (3:1 texto grande/UI), foco visível em todos os controles interativos, `<label>` associado a todo input, HTML semântico (`main`, `nav`, `button`, `table`) e navegação completa por teclado.
- **Responsividade:** validar layout e legibilidade em `360px` (mobile), `768px` (tablet) e `1280px` (desktop), sem overflow horizontal.
- **Textos centralizados:** toda string visível ao usuário vive em `src/messages/pt-BR.json` (nunca hardcoded no JSX).
- **Formatos brasileiros (`pt-BR`):**
  - Data: `dd/MM/yyyy` (ex.: `07/12/2026`); hora: `HH:mm` (24h, sempre no fuso do atleta).
  - Números: separador decimal `,` e milhar `.` (ex.: `12,5 km`, `1.250 m`).
  - Ritmo: `mm:ss/km` (ex.: `04:35/km`) sempre com `font-variant-numeric: tabular-nums` (`tabular-nums`).
- **Anti-estética genérica de IA:** proibido usar gradientes roxos decorativos, grade de cards todos idênticos sem hierarquia, emojis em títulos, ícones repetidos em todo item de lista ou sombras genéricas exageradas. Priorizar tipografia clara, hierarquia de dados de corrida e densidade funcional.

## Checklist
- [ ] Tokens de design do projeto usados (zero hex solto).
- [ ] Estados `loading`, `empty` e `error` implementados.
- [ ] WCAG 2.2 AA: contraste, foco visível, labels e teclado verificados.
- [ ] Layout testado para `360px`, `768px` e `1280px`.
- [ ] Textos em `src/messages/pt-BR.json`; datas/números em `pt-BR`.
- [ ] Ritmo em `mm:ss/km` com `tabular-nums`.
- [ ] Visual sóbrio e funcional (sem visual genérico de IA).

## Exemplo curto
```tsx
// Formatação de ritmo em s/km -> "mm:ss/km" (ex.: 275 -> "04:35/km")
export function formatPacePtBr(secondsPerKm: number): string {
  const min = Math.floor(secondsPerKm / 60);
  const sec = secondsPerKm % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}/km`;
}

// Uso com tabular-nums e label acessível:
// <span className="tabular-nums font-medium">{formatPacePtBr(paceSecPerKm)}</span>
```
