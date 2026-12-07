# ADR 004 — Não Integrar API do Strava no Cadência
Status: Aceita | Data: 2026-12-07
Decisão: Pular a integração opcional com a API do Strava (RF-23), mantendo entrada manual, upload FIT/GPX e integração direta Garmin Connect.
Motivo: Os termos vigentes da API do Strava (atualização de 01/06/2026) proíbem exibir dados a terceiros como treinadores (§6.1), limitam cache a no máximo 7 dias (§6.2, inviabilizando histórico de volume/PRs) e impõem assinatura paga e limites rígidos de atletas.
Consequência: Evitamos risco jurídico/contratual e dependência de terceiros restritivos; atletas que usam outros relógios importam via arquivo FIT/GPX sem perda de histórico.
