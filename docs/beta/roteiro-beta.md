# Roteiro do Beta Fechado (1 Assessoria • 10 a 20 Atletas Adultos)

**Duração sugerida:** 2 semanas (14 dias corridos) | **Meta:** provar uso real do núcleo antes da Fase 6.

## Semana 1 — Onboarding e prescrição
1. **Super Admin:** cria a assessoria no painel `/super-admin` com status `trial`.
2. **Owner / Treinador:** acessa `/atletas`, gera links de convite e envia a 10–20 atletas adultos (`>= 18` anos).
3. **Atletas:** aceitam convite (`/convite/[token]`), informam data de nascimento, aceitam Termos e optam pelo consentimento `health_data`, preenchem anamnese (`/perfil/anamnese`) e instalam o PWA (iPhone via Safari -> Tela de Início).
4. **Treinador:** registra teste de 3 km/5 km, confirma zonas Z1–Z5 (`/atletas/[id]`), monta planilha de 2 semanas (`/planilhas`) e publica (congelando zonas).

## Semana 2 — Execução, feedback e aderência
5. **Atletas:** abrem `/hoje` (incluindo teste em modo avião na aba `/semana`), registram corridas (manual e upload FIT/GPX), confirmam vínculo ao treino e enviam feedback pós-treino.
6. **Treinador:** responde fila em `/feedbacks`, acompanha adesão semanal e alerta de atletas sem atividade há N dias em `/atletas`.
7. **Fechamento (dia 14):** coleta do formulário de feedback, verificação de erros no Sentry e revisão de métricas de adesão.
