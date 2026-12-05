// Keyla Araújo
// Mapear mensagens de saudação automáticas e formato das opções no WhatsApp.
// Desenhar a árvore transicional de telas/menus (Início -> Seleção -> Confirmação).
//
// Os textos abaixo são o fallback usado quando o estabelecimento ainda não tem
// CONFIGURACOES_BOT gravada no banco (o banco tem prioridade).

import type { StatusPedido } from "@/types/bot";
import type { ContratoMensagensMVP } from "@/types/whatsapp";

export const BOT_MESSAGES: ContratoMensagensMVP = {
  saudacao: "Olá! Seja bem-vindo ao sistema AERO.",

  menuOpcoes: `Como podemos te ajudar hoje?

1 - Ver Cardápio / Fazer Pedido
2 - Acompanhar Status do Pedido
3 - Falar com Atendente 

Digite o número da opção desejada.`,

  despedida: "Atendimento finalizado. Obrigado por utilizar o AERO!",

  opcaoInvalida: "Opção não reconhecida. Por favor, escolha um número do menu.",
};

export const SAUDACAO_AUTOMATICA =
  "AERO - Assistente Eletrônico de Respostas Otimizadas\n\n" +
  "Olá! Recebemos sua mensagem e estamos aqui para te ajudar.\n\n" +
  "Acesse nosso cardápio pelo link abaixo, escolha o que deseja e " +
  'responda "confirmar" quando estiver pronto para fazer seu pedido.\n\n' +
  "Link do Cardápio: {{link_cardapio}}\n\n" +
  "Caso não queira fazer um pedido agora, é só nos avisar!";

export function montarSaudacaoComLink(linkCardapio: string): string {
  return SAUDACAO_AUTOMATICA.replace("{{link_cardapio}}", linkCardapio);
}

export const PALAVRAS_CONFIRMACAO: string[] = [
  "confirmar",
  "confirmo",
  "quero",
  "sim",
  "pedido",
  "fazer pedido",
];

export const MENSAGEM_INSTRUCAO =
  "Não consegui identificar sua confirmação.\n\n" +
  "Para confirmar seu pedido, responda com uma das opções:\n" +
  "confirmar | sim | quero | pedido\n\n" +
  "Ou acesse novamente o cardápio e revise sua escolha.";

export const MENSAGEM_CONFIRMACAO_PEDIDO =
  "Pedido recebido com sucesso!\n\n" +
  "Seu pedido foi registrado e o estabelecimento já foi notificado.\n" +
  "Assim que houver uma atualização, te avisamos aqui mesmo!\n\n" +
  "Para acompanhar o status, basta continuar conversando neste chat.";

export const MENSAGEM_SESSAO_EXPIRADA =
  "Sua sessão anterior expirou por inatividade. Vamos começar de novo!";

export const MENSAGEM_TIPO_NAO_SUPORTADO =
  "Por enquanto eu só consigo ler mensagens de texto. 🙂\n\n" +
  "Escreva *confirmar* para fazer seu pedido ou envie qualquer mensagem para ver as opções.";

export const MENSAGEM_PEDIDO_INEXISTENTE =
  "Você ainda não tem um pedido confirmado por aqui.\n\n" +
  "Responda *confirmar* para registrar seu pedido agora mesmo.";

/** Rótulo humano exibido ao cliente para cada status do pedido. */
export const ROTULOS_STATUS: Record<StatusPedido, string> = {
  PENDENTE: "PENDENTE (em preparação)",
  EM_PREPARO: "EM PREPARO",
  SAIU_PARA_ENTREGA: "SAIU PARA ENTREGA",
  ENTREGUE: "ENTREGUE",
  CANCELADO: "CANCELADO",
};

export function rotuloStatus(status: string): string {
  return ROTULOS_STATUS[status as StatusPedido] ?? status;
}

export function montarMensagemStatus(status: string): string {
  return (
    `Status do seu pedido: ${rotuloStatus(status)}.\n\n` +
    "Nosso time já está cuidando do seu pedido. Te avisaremos assim que sair para entrega!"
  );
}

export function montarNotificacaoProprietario(telefoneCliente: string): string {
  return (
    "Novo pedido recebido!\n\n" +
    `Um cliente (${telefoneCliente}) confirmou um pedido pelo AERO.\n` +
    "Acesse o painel para visualizar os detalhes e atualizar o status."
  );
}

/** Títulos de botão precisam caber no limite de 20 caracteres da Meta. */
export const BOTOES = {
  confirmar: { id: "confirmar", titulo: "Confirmar pedido" },
  status: { id: "status", titulo: "Atualizar status" },
} as const;
