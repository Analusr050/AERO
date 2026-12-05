# Relatorio de Entrega - AERO

Data: 25/11/2026
Projeto: AERO - Assistente Eletronico de Respostas Otimizadas
Desenvolvedoras: Ana Luiza e Keyla Araujo

---

## 1. Resumo Executivo

Nesta etapa foram concluidas as metas tecnicas e funcionais do assistente AERO correspondentes as fases de Recepcao de Eventos, Conexao Backend x WhatsApp, Demonstracao do MVP e Arquitetura da Maquina de Estados:

1. Recepcao e Parser do Webhook: Extracao estruturada do remetente e do conteudo textual recebido via WhatsApp Cloud API.
2. Catalogo de Mensagens e Fluxos: Padronizacao das mensagens de saudacao automatica, menu estatico, mensagens de instrucao e palavras de confirmacao.
3. Resposta Automatica Integrada: Processamento de ponta a ponta ligando o evento do Webhook ao envio de mensagens de volta ao cliente.
4. Motor da Maquina de Estados (State Engine): Controle do ciclo de vida das conversas atraves de estados formais (INICIO, SELECAO e CONFIRMACAO).
5. Arvore Transicional de Telas e Menus: Mapeamento detalhado dos fluxos, regras de negocio e condicoes de transicao entre telas.
6. Persistencia e Monitoramento: Banco de dados PostgreSQL (aero_dev) configurado e sincronizado via Prisma ORM, com exibicao em tempo real no painel web.

---

## 2. Componentes e Entregas Desenvolvidas

### 2.1 Parser do Webhook (src/utils/webhook-parser.ts e src/types/whatsapp.ts)
- Funcao de validacao de estrutura da Meta (ehPayloadValido).
- Parser otimizado (parsearPayloadWebhook) para extrair remetente, mensagem de texto, identificador e timestamp.
- Tipagem TypeScript completa dos eventos de entrada da WhatsApp Cloud API.

### 2.2 Mensagens e Contratos do Bot (src/constants/bot-messages.ts)
- Saudacao inicial com link parametrizado do cardapio.
- Lista sanitizada de termos de confirmacao (confirmar, sim, quero, pedido).
- Mensagem de orientacao amigavel para entradas invalidas.
- Notificacao automatica de novo pedido direcionada ao proprietario do estabelecimento.

### 2.3 Maquina de Estados - State Engine (src/services/bot.service.ts e src/types/bot.ts)
- Gerenciamento de sessoes ativas em memoria.
- Funcao deterministica de transicao de estados:
  - INICIO: Recebe primeiro contato, entrega saudacao e link do cardapio, transiciona para SELECAO.
  - SELECAO: Avalia texto com sanitizacao. Se contem termo de confirmacao, avanca para CONFIRMACAO e agenda notificacao ao lojista. Se nao contem, mantém em SELECAO e envia instrucao.
  - CONFIRMACAO: Retorna status atual do pedido para mensagens posteriores.
- Sanitizacao textual (src/utils/sanitization.ts) para remocao de acentos e padronizacao em caixa baixa.

### 2.4 Rota Principal do Webhook (src/app/api/webhook/route.ts)
- Endpoint GET: Handshake de verificacao com token da Meta (hub.verify_token e hub.challenge).
- Endpoint POST: Recepcao assincrona, gravacao da mensagem recebida no PostgreSQL, processamento pela Maquina de Estados e disparo das respostas ao WhatsApp e gravacao das mensagens enviadas.

### 2.5 Persistencia no Banco de Dados
- Banco PostgreSQL aero_dev provisionado.
- Schema Prisma com modelos Usuario, Mensagem e enum DirecaoMensagem (RECEBIDA e ENVIADA).
- Migration 20261116141252_historico_mensagens aplicada.

---

## 3. Guia de Demonstracao para o Professor

Para apresentar a solucao funcionando de forma pratica e objetiva, siga os passos abaixo:

### Passo 1: Inicializacao dos Servicos
1. No terminal do projeto, inicie o servidor Next.js:
   npm run dev
2. Abra o painel administrativo de conversas no navegador:
   http://localhost:3000/historico
   O painel exibira o status Conectado e ficara pronto para monitorar as mensagens em tempo real.

### Passo 2: Demonstracao Pratica (Opcao A - Via Celular e WhatsApp Real)
1. Inicie o tunel ngrok para expor o servidor local:
   ngrok http 3000
2. Configure a URL gerada no painel da Meta for Developers:
   https://<seu-ngrok>.ngrok-free.app/api/webhook
3. No WhatsApp do celular de teste:
   - Envie uma mensagem inicial (ex: "Ola").
   - Demonstre que o bot responde imediatamente com a saudacao e o link do cardapio.
   - Envie um texto fora do padrao (ex: "Entregam em outra cidade?"). O bot respondera orientando as opcoes validas.
   - Responda "confirmar". O bot confirmara o pedido e notificara o numero do proprietario.
4. No navegador (http://localhost:3000/historico), aponte para o professor que todas as mensagens trafegadas aparecem em tempo real no painel sem recarregar a pagina.

### Passo 3: Demonstracao Pratica (Opcao B - Via Script Automatizado)
Caso deseje demonstrar a logica de ponta a ponta sem depender de rede externa ou celular:
1. Com o servidor rodando em um terminal, execute em outro terminal:
   npm run demo
2. O script disparara as 4 etapas do fluxo oficial (Saudacao, Tratamento de Invalido, Confirmacao e Consulta de Status).
3. Verifique o resultado no terminal e no painel web em http://localhost:3000/historico.

### Passo 4: Verificacao no Banco de Dados
Para demonstrar que os dados estao gravados diretamente no PostgreSQL:
1. Execute:
   npm run verificar
2. O terminal exibira o relatorio consolidado de mensagens recebidas, mensagens enviadas e a listagem de registros da tabela Mensagem.
