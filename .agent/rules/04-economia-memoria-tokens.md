ECONOMIA DE MEMÓRIA (o notebook tem 8 GB de RAM)
- Nunca iniciar por conta própria: servidor de desenvolvimento, build, testes E2E, Playwright, Docker, Supabase local, navegador. Dizer o comando e esperar eu rodar. No máximo um processo pesado por vez; encerrá-lo ao terminar.
- Sem Docker nem Supabase local. Usar o projeto Supabase de desenvolvimento na nuvem.
- Não ler nem indexar node_modules, .next, dist, coverage, supabase/.temp.
- Arquivos de até cerca de 250 linhas. Dividir em módulos.
- Não adicionar ferramentas pesadas (monorepo, Storybook, bundlers extras) sem pedido.
- Manter no máximo 1 MCP ativo por vez.
- Se a conversa ficar longa ou o editor travar, parar e me pedir para abrir uma conversa nova.

ECONOMIA DE TOKENS
- Ler só o necessário: busca e intervalos de linhas, não arquivos inteiros. De docs/briefing.md, ler apenas as seções citadas no bloco.
- Plano de até 10 linhas; não repetir o enunciado.
- Editar com mudanças pontuais; nunca reescrever um arquivo inteiro para mudar poucas linhas; não regenerar arquivos que não mudaram.
- Não colar arquivos longos nem logs completos na resposta: citar caminho e linhas. Em comandos, limitar a saída (head, tail).
- Não criar documentação, exemplos ou testes além do pedido.
- Falhou duas vezes do mesmo jeito: parar e explicar, sem repetir a tentativa.
- Uma conversa por bloco. Ao terminar, escrever em docs/progresso.md (até 8 linhas): o que está pronto, decisões, pendências. O próximo bloco começa lendo só esse arquivo.
