PRIVACIDADE, SAÚDE E MENORES
- Anamnese e dados de saúde são sensíveis (LGPD art. 11). Leitura só por RPC ou Server Action que grava em audit_logs na mesma transação. Nunca SELECT direto pelo cliente.
- Acesso do treinador a dados de saúde exige consentimento ativo (consents.purpose = 'health_data' e revoked_at is null).
- Rotas GPS revelam a casa do atleta: bucket privado, URL assinada curta, corte de início e fim (profiles.privacy_radius_m) aplicado no backend antes de gravar.
- Cupons, diretório e parceiros nunca recebem dados do atleta.
- Estado "pulado" derivado no fuso do atleta, nunca em job à meia-noite UTC.
- Menores de 18 anos: cadastro bloqueado no MVP pela data de nascimento. O fluxo de responsável (RF-25 a RF-30) só na Fase 6. Não construir antes.
- Assessoria em read_only: o staff perde a escrita; o atleta mantém leitura e exportação dos próprios dados.
