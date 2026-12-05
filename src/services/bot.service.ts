// Ana Luíza
// Implementar a estrutura da Máquina de Estados (State Engine) para controlar etapas do chat.
//
// A FSM agora é persistida em CONVERSAS (estado_atual + ultima_interacao) e cada
// transição é auditada em LOGS_CONVERSAS. Os textos vêm de CONFIGURACOES_BOT e o
// status exibido ao cliente vem de PEDIDOS, não mais de uma constante fixa.

import {
  BOTOES,
  MENSAGEM_PEDIDO_INEXISTENTE,
  MENSAGEM_SESSAO_EXPIRADA,
  MENSAGEM_TIPO_NAO_SUPORTADO,
  montarMensagemStatus,
  montarNotificacaoProprietario,
} from "@/constants/bot-messages";
import type { AcaoBot, EstadoChat, MensagemSaida } from "@/types/bot";
import type { TipoMensagemRecebida } from "@/types/whatsapp";
import { sanitizarTexto } from "@/utils/sanitization";
import {
  aplicarTimeout,
  atualizarInteracao,
  normalizarEstado,
  obterOuCriarConversa,
  registrarTransicao,
} from "./conversas.service";
import type { EstabelecimentoAtivo } from "./estabelecimentos.service";
import { criarPedido, obterPedidoAtual } from "./pedidos.service";

export interface EntradaAtendimento {
  telefoneCliente: string;
  texto: string;
  tipoMensagem: TipoMensagemRecebida;
  estabelecimento: EstabelecimentoAtivo;
}

export interface ResultadoAtendimento {
  conversaId: number;
  estadoAnterior: EstadoChat;
  estadoAtual: EstadoChat;
  mensagens: MensagemSaida[];
  notificarProprietario?: { telefone: string; mensagem: string };
  tipoAcao: AcaoBot;
  sessaoExpirada: boolean;
  pedidoId?: number;
}

export type DecisaoTexto = "confirmar" | "instrucao";

/** RN02 — correspondência por substring sobre texto sanitizado. */
export function decidirPorTexto(texto: string, palavrasConfirmacao: string[]): DecisaoTexto {
  const limpo = sanitizarTexto(texto);

  if (!limpo) return "instrucao";

  const confirmou = palavrasConfirmacao.some((palavra) => limpo.includes(sanitizarTexto(palavra)));

  return confirmou ? "confirmar" : "instrucao";
}

function montarBoasVindas(modelo: string, linkCardapio: string): string {
  if (modelo.includes("{{link_cardapio}}")) {
    return modelo.replace("{{link_cardapio}}", linkCardapio);
  }
  return `${modelo}\n\nLink do Cardápio: ${linkCardapio}`;
}

interface PassoEstado {
  mensagens: MensagemSaida[];
  proximoEstado: EstadoChat;
  tipoAcao: AcaoBot;
  notificarProprietario?: { telefone: string; mensagem: string };
  pedidoId?: number;
}

async function executarEstado(
  estado: EstadoChat,
  entrada: EntradaAtendimento,
): Promise<PassoEstado> {
  const { estabelecimento, telefoneCliente, texto } = entrada;
  const { configuracao } = estabelecimento;
  const linkCardapio = estabelecimento.linkCardapio;

  switch (estado) {
    case "INICIAL":
      return {
        mensagens: [
          {
            tipo: "botoes",
            texto: montarBoasVindas(configuracao.mensagemBoasVindas, linkCardapio),
            botoes: [BOTOES.confirmar],
            botaoLink: { titulo: "Abrir cardápio", url: linkCardapio },
          },
        ],
        proximoEstado: "LINK_ENVIADO",
        tipoAcao: "ENVIAR_SAUDACAO",
      };

    case "LINK_ENVIADO": {
      const decisao = decidirPorTexto(texto, configuracao.palavrasConfirmacao);

      if (decisao === "instrucao") {
        return {
          mensagens: [
            {
              tipo: "botoes",
              texto: configuracao.mensagemInstrucao,
              botoes: [BOTOES.confirmar],
              botaoLink: { titulo: "Abrir cardápio", url: linkCardapio },
            },
          ],
          proximoEstado: "LINK_ENVIADO",
          tipoAcao: "INSTRUCAO_INVALIDA",
        };
      }

      const pedido = await criarPedido({
        estabelecimentoId: estabelecimento.id,
        telefoneCliente,
      });

      return {
        mensagens: [
          {
            tipo: "botoes",
            texto: configuracao.mensagemConfirmacao,
            botoes: [BOTOES.status],
          },
        ],
        proximoEstado: "PEDIDO_CONFIRMADO",
        tipoAcao: "CONFIRMAR_PEDIDO",
        pedidoId: pedido.id,
        notificarProprietario: estabelecimento.telefoneProprietario
          ? {
              telefone: estabelecimento.telefoneProprietario,
              mensagem: montarNotificacaoProprietario(telefoneCliente),
            }
          : undefined,
      };
    }

    case "PEDIDO_CONFIRMADO": {
      const pedido = await obterPedidoAtual(estabelecimento.id, telefoneCliente);

      return {
        mensagens: [
          {
            tipo: "botoes",
            texto: pedido ? montarMensagemStatus(pedido.status) : MENSAGEM_PEDIDO_INEXISTENTE,
            botoes: pedido ? [BOTOES.status] : [BOTOES.confirmar],
          },
        ],
        proximoEstado: "PEDIDO_CONFIRMADO",
        tipoAcao: "STATUS_PEDIDO",
        pedidoId: pedido?.id,
      };
    }
  }
}

/**
 * Ponto de entrada do motor: aplica timeout, executa o estado atual, persiste a
 * transição e devolve as mensagens que o webhook deve enviar.
 */
export async function processarAtendimento(
  entrada: EntradaAtendimento,
): Promise<ResultadoAtendimento> {
  const { estabelecimento, telefoneCliente } = entrada;
  const conversaInicial = await obterOuCriarConversa(estabelecimento.id, telefoneCliente);

  const { conversa, sessaoExpirada } = await aplicarTimeout(
    conversaInicial,
    estabelecimento.configuracao.tempoExpiracaoMinutos,
  );

  const estadoAnterior = normalizarEstado(conversaInicial.estadoAtual);
  const estadoAtual = normalizarEstado(conversa.estadoAtual);

  const avisos: MensagemSaida[] = sessaoExpirada
    ? [{ tipo: "texto", texto: MENSAGEM_SESSAO_EXPIRADA }]
    : [];

  if (entrada.tipoMensagem === "nao_suportado") {
    await atualizarInteracao(conversa.id);

    return {
      conversaId: conversa.id,
      estadoAnterior,
      estadoAtual,
      mensagens: [...avisos, { tipo: "texto", texto: MENSAGEM_TIPO_NAO_SUPORTADO }],
      tipoAcao: "TIPO_NAO_SUPORTADO",
      sessaoExpirada,
    };
  }

  const passo = await executarEstado(estadoAtual, entrada);

  if (passo.proximoEstado !== estadoAtual) {
    await registrarTransicao(conversa.id, estadoAtual, passo.proximoEstado);
  } else {
    await atualizarInteracao(conversa.id);
  }

  return {
    conversaId: conversa.id,
    estadoAnterior,
    estadoAtual: passo.proximoEstado,
    mensagens: [...avisos, ...passo.mensagens],
    notificarProprietario: passo.notificarProprietario,
    tipoAcao: passo.tipoAcao,
    sessaoExpirada,
    pedidoId: passo.pedidoId,
  };
}
