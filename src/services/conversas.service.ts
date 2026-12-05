import type { Conversa } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { EstadoChat } from "@/types/bot";

const ALIASES: Record<string, EstadoChat> = {
  INICIAL: "INICIAL",
  INICIO: "INICIAL",
  LINK_ENVIADO: "LINK_ENVIADO",
  SELECAO: "LINK_ENVIADO",
  PEDIDO_CONFIRMADO: "PEDIDO_CONFIRMADO",
  CONFIRMACAO: "PEDIDO_CONFIRMADO",
};

/** Converte o valor gravado em CONVERSAS.estado_atual para um estado válido. */
export function normalizarEstado(estado: string | null | undefined): EstadoChat {
  return ALIASES[estado ?? ""] ?? "INICIAL";
}

export interface ResultadoSessao {
  conversa: Conversa;
  estadoAnterior: EstadoChat;
  sessaoExpirada: boolean;
}

/** Cria a conversa na primeira mensagem e reaproveita nas seguintes. */
export async function obterOuCriarConversa(
  estabelecimentoId: number,
  telefoneCliente: string,
): Promise<Conversa> {
  return prisma.conversa.upsert({
    where: {
      estabelecimentoId_telefoneCliente: { estabelecimentoId, telefoneCliente },
    },
    update: {},
    create: {
      estabelecimentoId,
      telefoneCliente,
      estadoAtual: "INICIAL",
    },
  });
}

export async function obterConversa(
  estabelecimentoId: number,
  telefoneCliente: string,
): Promise<Conversa | null> {
  return prisma.conversa.findUnique({
    where: {
      estabelecimentoId_telefoneCliente: { estabelecimentoId, telefoneCliente },
    },
  });
}

/** Atualiza estado + última interação e grava a transição em LOGS_CONVERSAS. */
export async function registrarTransicao(
  conversaId: number,
  estadoAnterior: EstadoChat,
  estadoNovo: EstadoChat,
): Promise<Conversa> {
  const [conversa] = await prisma.$transaction([
    prisma.conversa.update({
      where: { id: conversaId },
      data: { estadoAtual: estadoNovo, ultimaInteracao: new Date() },
    }),
    prisma.logConversa.create({
      data: { conversaId, estadoAnterior, estadoNovo },
    }),
  ]);

  return conversa;
}

/** Mantém a sessão viva mesmo quando a mensagem não muda de estado. */
export async function atualizarInteracao(conversaId: number): Promise<Conversa> {
  return prisma.conversa.update({
    where: { id: conversaId },
    data: { ultimaInteracao: new Date() },
  });
}

/**
 * RN03 — reset de estado por inatividade. Se a diferença entre agora e
 * `ultimaInteracao` passar de `tempoExpiracaoMinutos`, a conversa volta para
 * INICIAL e a transição fica registrada.
 */
export async function aplicarTimeout(
  conversa: Conversa,
  tempoExpiracaoMinutos: number,
): Promise<ResultadoSessao> {
  const estadoAnterior = normalizarEstado(conversa.estadoAtual);

  if (estadoAnterior === "INICIAL") {
    return { conversa, estadoAnterior, sessaoExpirada: false };
  }

  const limite = conversa.ultimaInteracao.getTime() + tempoExpiracaoMinutos * 60_000;

  if (Date.now() <= limite) {
    return { conversa, estadoAnterior, sessaoExpirada: false };
  }

  const atualizada = await registrarTransicao(conversa.id, estadoAnterior, "INICIAL");

  return { conversa: atualizada, estadoAnterior, sessaoExpirada: true };
}
