GUARDRAILS (INVIOLÁVEIS)

SEGREDOS E DADOS
- Nunca escrever chaves, tokens ou senhas em código, commit, log ou exemplo. Variáveis de ambiente; .env fora do git; .env.example sem valores.
- service_role do Supabase só no servidor, nunca no cliente.
- Dados de teste só fictícios. Nunca incluir dados de pessoas reais nem de menores reais.
- Nunca registrar em log: anamnese, dados de saúde, rotas ou coordenadas, telefone, documentos.

BANCO
- Schema só por migrations versionadas em supabase/migrations.
- Toda tabela nova nasce com RLS ativado e políticas explícitas. Tabela sem RLS é bug bloqueante.
- Proibido sem confirmação: DROP, TRUNCATE, DELETE sem WHERE, reset de banco. Nunca em produção. Trabalhar só no projeto Supabase de desenvolvimento.
- pace_zone_sets é append-only: sem UPDATE e sem DELETE.

TERMINAL E GIT
- Proibido sem confirmação: rm -rf fora de pastas de build, git push --force, git reset --hard, reescrever histórico, instalar pacote global, curl | sh.
- Sem push direto na branch principal; branch e PR.
- Antes de instalar dependência: está mantida, licença compatível e não há solução no projeto.

ESCOPO
- Não mexer fora do escopo do bloco. Se precisar, avisar e justificar.
- Não remover teste para fazê-lo passar. Não desligar lint nem RLS para destravar.
- Sem integração real (Garmin, Strava, Asaas, push, e-mail) sem pedido explícito: usar ports e drivers simulados.
- Cadastro de menores de 18 anos fica bloqueado (MINORS_ENABLED=false) até decisão explícita minha.

PRONTO QUANDO
[ ] compila; type-check, lint e testes passam
[ ] RLS e papéis verificados nos dados tocados
[ ] estados de carregamento, vazio e erro tratados
[ ] sem segredo, sem console.log solto, sem TODO sem dono
[ ] docs/progresso.md atualizado

RESPOSTA FINAL (máx. 15 linhas)
1) O que foi feito 2) Arquivos alterados 3) Como validar 4) O que NÃO foi testado 5) Próximo passo
