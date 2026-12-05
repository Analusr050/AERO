<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Historico de Engenharia e Contexto para Agentes - AERO

## 1. O que foi feito hoje (25/11/2026)

Implementacao e consolidacao das tarefas de Ana Luiza e Keyla Araujo referentes as sprints de MVP e Maquina de Estados:

- 19/10 (Recepcao de Eventos - POST):
  - Ana Luiza: Criacao do parser simplificado do payload do WhatsApp em `src/utils/webhook-parser.ts` e definicao das interfaces em `src/types/whatsapp.ts`.
  - Keyla Araujo: Mapeamento das mensagens de saudacao automatica e formato das opcoes em `src/constants/bot-messages.ts`.

- 21/10 (Conexao Backend x WhatsApp):
  - Ana Luiza: Integracao do Webhook ao envio de resposta automatica no endpoint `src/app/api/webhook/route.ts`.
  - Keyla Araujo: Criacao da suite de testes de fluxo real em `tests/bot-flow.test.mjs`.

- 28/10 (Demonstracao MVP - Mes 1):
  - Ana Luiza e Keyla Araujo: Elaboracao do roteiro oficial de demonstracao em `docs/roteiro-demonstracao-mvp.md`, criacao do script de simulacao interativa em `scripts/demonstracao-mvp.mjs` e integracao do comando `npm run demo` no `package.json`.

- 02/11 (Arquitetura da Maquina de Estados):
  - Ana Luiza: Implementacao do State Engine em `src/services/bot.service.ts`, modulo de sanitizacao em `src/utils/sanitization.ts`, tipos em `src/types/bot.ts` e suite de testes de transicao em `tests/bot-engine.test.mjs`.
  - Keyla Araujo: Mapeamento e desenho da arvore transicional de telas e menus em `docs/arvore-transicional.md`.

---

## 2. Erros encontrados e como foram resolvidos

### Erro 1: "Decorators are not valid here. @[/tests/bot-flow.test.mjs:L6]"
- Causa: Tags JSDoc `@param` foram inseridas no arquivo sem os delimitadores de bloco de comentario `/** ... */`. O parser de JavaScript interpretou o `@` como decorador experimental, que nao e valido nessa posicao.
- Solucao: As tags malformadas foram removidas e a documentacao do arquivo foi padronizada em formato de comentario regular.

### Erro 2: Conflitos de mesclagem ao puxar atualizacoes da branch remota (git pull origin main)
- Causa: Arquivos locais divergiram da branch remota em `.gitignore`, `package.json` e `package-lock.json`.
- Solucao:
  - No `.gitignore`, combinamos as exclusoes locais completas (incluindo `.env*.local`, `*.tsbuildinfo`, `dist/`, `coverage/`) com as da remota.
  - No `package.json`, preservamos as dependencias do Prisma (`@prisma/client`, `prisma`) e scripts adicionados pela remota, mantendo a configuracao do Biome e Next.js.
  - Em `package-lock.json`, restauramos o stage remoto integro compativel e concluimos o merge com commit.

### Erro 3: Biome Linter acusando falha fatal de configuracao ("Found an unknown key ignore")
- Causa: O `biome.json` continha a chave obsoleta `files.ignore` nao suportada no Biome 2.x, alem de `rules.recommended: true` e regra depreciada `quickfix.biome` no `.vscode/settings.json`.
- Solucao: Migrado para `files.includes: ["**", "!**/.next", ...]`, atualizado para `preset: "recommended"`, substituto `source.fixAll.biome` no VS Code e executado `npx biome check --write` em todos os arquivos.

### Erro 4: "Error: Module not found: Can't resolve '@prisma/client'" e retorno de HTML com "Unexpected token '<'"
- Causa: O `package.json` declarava `@prisma/client`, mas os pacotes nao haviam sido baixados em `node_modules` e os artefatos de tipo do Prisma nao haviam sido gerados. Ao tentar carregar rotas que usam o banco, o Next.js quebrava com HTTP 500 renderizando pagina HTML de erro em vez de JSON.
- Solucao: Executado `npm install @prisma/client@6.19.3 prisma@6.19.3` seguido de `npx prisma generate` e criacao do `.env` com base em `.env.example`.

### Erro 5: "Runtime TypeError: routeModule.ensureInstrumentation is not a function"
- Causa: A pasta `.next` continha modulos compilados em cache desatualizados de uma versao anterior do Next.js e antes da instalacao dos pacotes.
- Solucao: Removida a pasta de cache `.next` (`rm -rf .next`). Ao reiniciar o servidor, o Next.js gerou uma compilacao limpa compativel.

### Erro 6: "Authentication failed against database server"
- Causa: A URL de conexao no `.env` utilizava a senha de exemplo `postgres:postgres`, que diferia da senha configurada no servico PostgreSQL da maquina local.
- Solucao: A senha do usuario postgres no PostgreSQL local foi redefinida para corresponder a `postgres` atraves de comando administrativo no terminal.

### Erro 7: "Database `(not available)` does not exist"
- Causa: Apos a autenticacao bem-sucedida, o banco de dados fisico `aero_dev` ainda nao existia no PostgreSQL.
- Solucao: Executado `npx prisma migrate dev`, que criou automaticamente o banco `aero_dev` e aplicou a migration `20261116141252_historico_mensagens`.

### Erro 8: "node: bad option: --env-file-if-exists=.env"
- Causa: A versao do Node.js instalada no ambiente (v18.19.1) nao suporta o argumento CLI `--env-file-if-exists` (introduzido apenas no Node v20.6.0+).
- Solucao: Ajustados os comandos de script no `package.json` para executar diretamente os arquivos (`node scripts/...`), uma vez que o Prisma e o Next.js carregam nativamente o `.env`.

---

## 3. Planejamento para as proximas duas semanas

Seguindo o cronograma oficial da disciplina para Ana Luiza e Keyla Araujo:

### Semana 1:
- 04/11 (Quarta - 2 Aulas) - Foco: Arvores de Decisao Avancadas
  - Ana Luiza: Desenvolver algoritmo de roteamento que direciona o usuario conforme seu estado e escolha.
  - Keyla Araujo: Criar textos de resposta para todas as opcoes de menu e mensagens de erro de digitacao.
  - Tarefa Integrada: Consolidar a query otimizada de atualizacao de estado por numero de telefone.

- 09/11 (Segunda - 1 Aula) - Foco: Mensagens Interativas (Botoes)
  - Ana Luiza: Implementar no backend o envio de mensagens interativas com botoes de resposta rapida da Meta (Interactive Buttons).
  - Keyla Araujo: Cadastrar opcoes de menu formatadas em botoes interativos.
  - Tarefa Integrada: Adaptar o parser do Webhook para interpretar cliques em botoes interativos.

### Semana 2:
- 11/11 (Quarta - 2 Aulas) - Foco: Listas Interativas e Menus
  - Ana Luiza: Desenvolver suporte a mensagens no formato de Lista de Opcoes (Interactive List Messages).
  - Keyla Araujo: Mapear opcoes secundarias e menus detalhados para navegacao do usuario no assistente.
  - Tarefa Integrada: Indexar tabelas de historico e sessoes no PostgreSQL para consultas de alta performance.

- 16/11 (Segunda - 1 Aula) - Foco: Gestao de Timeout de Sessao
  - Ana Luiza: Implementar rotina de expiracao automatica de sessao apos 10 minutos de inatividade.
  - Keyla Araujo: Criar fluxo de aviso de sessao expirada e opcao de reiniciar o atendimento.
  - Tarefa Integrada: Desenvolver rotina no banco de dados para limpeza e reset de sessoes expiradas.
