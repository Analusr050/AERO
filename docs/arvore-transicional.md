# Árvore Transicional de Telas e Menus — AERO

> **Data da Aula:** 02/11  
> **🧑‍💻 Keyla Araújo:** Desenhar a árvore transicional de telas/menus (Início -> Seleção -> Confirmação).  
> **👩‍💻 Ana Luíza:** Implementar a estrutura da Máquina de Estados (State Engine) para controlar etapas do chat.

---

## 1. Visão Geral da Máquina de Estados Finitos (FSM)

A navegação conversacional do assistente **AERO** é modelada como uma Máquina de Estados Finitos com 3 estados principais de atendimento:

```
[ INÍCIO ] ─────── (Qualquer Mensagem) ───────► [ SELEÇÃO ]
                                                    │
                 ┌──────────────────────────────────┴──────────────────────────────────┐
                 │                                                                     │
       (Texto sem confirmação)                                               (Palavra de confirmação)
                 │                                                                     │
                 ▼                                                                     ▼
           [ Permanece em ]                                                     [ CONFIRMAÇÃO ]
             [ SELEÇÃO ]                                                               │
                                                                               (Mensagens seguintes)
                                                                                       │
                                                                                       ▼
                                                                                [ Permanece em ]
                                                                                [ CONFIRMAÇÃO ]
```

---

## 2. Diagrama Detalhado de Transições (Mermaid)

```mermaid
stateDiagram-v2
    [*] --> INICIO: Cliente envia 1ª mensagem

    state INICIO {
        [*] --> AguardandoPrimeiroContato
        AguardandoPrimeiroContato --> MensagemRecebida: Recebe texto
    }

    INICIO --> SELECAO: Dispara Saudação + Link do Cardápio

    state SELECAO {
        [*] --> CardapioEntregue
        CardapioEntregue --> AvaliandoTexto: Cliente digita resposta
        AvaliandoTexto --> ReenviarInstrucao: Texto não reconhecido
        ReenviarInstrucao --> CardapioEntregue: Mantém estado SELECAO
    }

    SELECAO --> CONFIRMACAO: Reconhece termo de confirmação (ex: "confirmar", "sim", "pedido")

    state CONFIRMACAO {
        [*] --> PedidoRegistrado
        PedidoRegistrado --> NotificaProprietario: Envia aviso ao WhatsApp do lojista
        NotificaProprietario --> ConsultaStatus: Cliente envia nova mensagem
        ConsultaStatus --> ExibeStatus: Retorna "Status: PENDENTE (em preparação)"
    }
```

---

## 3. Matriz de Estados, Telas e Comportamentos

| Estado Atual | Gatilho / Entrada do Cliente | Condição / Regra de Negócio | Próximo Estado | Tela / Resposta Enviada |
| :--- | :--- | :--- | :--- | :--- |
| **INÍCIO** | Qualquer mensagem (ex: *"olá"*, *"boa tarde"*, *"oi"*) | Primeira interação da sessão | **SELEÇÃO** | Mensagem de boas-vindas com link dinâmico do cardápio e orientação para confirmação. |
| **SELEÇÃO** | Contém palavra-chave (*"confirmar"*, *"sim"*, *"quero"*, *"pedido"*) | Correspondência por substring sanitizada (RN02) | **CONFIRMAÇÃO** | Confirmação do pedido registrada + disparo de notificação imediata ao proprietário. |
| **SELEÇÃO** | Texto qualquer que não contenha palavras de confirmação | Entrada não reconhecida | **SELEÇÃO** | Mensagem de instrução amigável orientando os comandos válidos. |
| **CONFIRMAÇÃO** | Qualquer mensagem enviada após confirmação | Sessão com pedido confirmado | **CONFIRMAÇÃO** | Resposta automática informando status atual do pedido (*PENDENTE*). |
| **QUALQUER** | Inatividade superior a 60 minutos | Timeout de sessão (RN03) | **INÍCIO** | Sessão é resetada para o estado inicial no próximo contato. |

---

## 4. Telas e Conteúdo das Mensagens

### Tela 1: Boas-Vindas & Cardápio (`INÍCIO` ➔ `SELEÇÃO`)
```text
🤖 AERO — Assistente Eletrônico de Respostas Otimizadas

Olá! Recebemos sua mensagem e estamos aqui para te ajudar. 😊

Acesse nosso cardápio pelo link abaixo, escolha o que deseja e responda *"confirmar"* quando estiver pronto para fazer seu pedido.

🔗 Link do Cardápio: https://seusite.com/cardapio

_Caso não queira fazer um pedido agora, é só nos avisar!_
```

### Tela 2: Orientação / Entrada Inválida (`SELEÇÃO` ➔ `SELEÇÃO`)
```text
Não consegui identificar sua confirmação. 🤔

Para confirmar seu pedido, responda com uma das opções:
➡️ confirmar | sim | quero | pedido

Ou acesse novamente o cardápio e revise sua escolha.
```

### Tela 3: Confirmação do Pedido (`SELEÇÃO` ➔ `CONFIRMAÇÃO`)
```text
✅ Pedido recebido com sucesso!

Seu pedido foi registrado e o estabelecimento já foi notificado.
Assim que houver uma atualização, te avisamos aqui mesmo! 🚀

_Para acompanhar o status, basta continuar conversando neste chat._
```

### Tela 4: Status do Pedido (`CONFIRMAÇÃO` ➔ `CONFIRMAÇÃO`)
```text
Status do seu pedido: PENDENTE (em preparação).

Nosso time já está cuidando do seu pedido. Te avisaremos assim que sair para entrega!
```

