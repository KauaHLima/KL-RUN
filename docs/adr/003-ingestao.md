# ADR 003 — Ingestão Assíncrona de FIT/GPX via Route Handler
Status: Aceita | Data: 2026-12-07
Decisão: Implementar a interface `ActivityIngestion` com padrão em Next.js Route Handler (`maxDuration = 60`), em vez de Supabase Edge Function.
Motivo: Supabase Edge Functions impõem limite rígido de 2 s de CPU ativa e 256 MB de RAM (erro 546), arriscado para arquivos FIT/GPX de até 20 MB com SHA-256, `best_efforts`, corte de privacidade e Douglas-Peucker.
Consequência: Mantemos port `ActivityIngestion` desacoplado para migrar facilmente para worker dedicado se o volume crescer; uploads continuam indo direto ao Storage privado via signed upload URL.
