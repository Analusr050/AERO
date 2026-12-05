# Roteiro Oficial de Demonstração do MVP (Mês 1)

> **Data da Aula:** 28/10  
> **👩‍💻 Ana Luíza:** Apresentar ao professor a primeira versão do AERO respondendo mensagens ao vivo no celular.  
> **🧑‍💻 Keyla Araújo:** Demonstrar o fluxo de saudação e menu estático funcionando diretamente no WhatsApp.  
> **👨‍💻 Nathanael Jackson:** Exibir os registros de conversas salvas em tempo real no banco de dados.

---

## 1. Objetivo da Apresentação
Demonstrar a primeira fatia vertical funcional (*Vertical Slice*) do assistente AERO operando ponta a ponta:
1. O cliente envia mensagens de um smartphone pessoal para o WhatsApp Business da aplicação.
2. O servidor Next.js recebe o webhook via túnel público (ngrok), processa pela Máquina de Estados e responde instantaneamente ao celular do cliente.
3. As conversas trafegadas são salvas no PostgreSQL e exibidas ao vivo na tela administrativa `/historico`.

---

## 2. Pré-Requisitos e Setup da Demonstração

1. **Subir a aplicação Next.js:**
   ```bash
   npm run dev
   ```
2. **Abrir o painel de monitoramento no navegador:**
   - Acesse `http://localhost:3000/historico` para exibir a chegada das mensagens em tempo real.
3. **Expor a porta com ngrok (para recepção de eventos do celular real):**
   ```bash
   ngrok http 3000
   ```
   - No painel da Meta for Developers, configure o Webhook URL com:  
     `https://<seu-ngrok>.ngrok-free.app/api/webhook`  
   - Token de verificação: valor definido na variável `VERIFY_TOKEN`.

---

## 3. Passo a Passo do Roteiro ao Vivo (Live Demo)

### Etapa 1: Saudação e Menu Estático no Celular (Keyla Araújo)
1. Pegue o celular pessoal cadastrado como número de teste no WhatsApp Cloud API.
2. Envie uma mensagem inicial para o número do bot (ex: *"Oi"*, *"Boa tarde"* ou *"Olá"*).
3. **Comportamento esperado ao vivo no celular:**
   - O bot responde em menos de 2 segundos com a mensagem oficial de boas-vindas do AERO.
   - É exibido o link do cardápio digital e as instruções para confirmação.
4. **Verificação no painel web (`/historico`):**
   - Mostre ao professor que a mensagem recebida e a saudação enviada já aparecem na tela sem necessidade de recarregar a página.

### Etapa 2: Interação e Resposta Automática da Confirmação (Ana Luíza)
1. No mesmo celular, responda: *"Quero confirmar o meu pedido"*.
2. **Comportamento esperado ao vivo no celular:**
   - O bot detecta a palavra de confirmação via State Engine.
   - Responde com a mensagem de confirmação de pedido registrado.
   - Dispara a notificação de novo pedido para o WhatsApp do proprietário (`TELEFONE_PROPRIETARIO`).
3. Envie uma mensagem extra (ex: *"Qual o status?"*):
   - O bot responde com o status atual (*"Status do seu pedido: PENDENTE"*).

### Etapa 3: Demonstração de Tratamento de Entrada Inválida (Keyla Araújo)
1. Envie uma frase desconhecida (ex: *"Qual o CEP daqui?"*).
2. O bot devolve a mensagem de orientação com as opções válidas de comando.

---

## 4. Execução Alternativa por Script de Demonstração
Caso a internet ou o painel da Meta fiquem instáveis no momento da aula, execute a simulação automatizada do fluxo completo:

```bash
npm run demo
```
ou
```bash
node scripts/demonstracao-mvp.mjs
```
Esse comando dispara o ciclo completo de mensagens contra a API local e valida visualmente o comportamento do bot e do banco de dados.

