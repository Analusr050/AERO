import type { Pedido } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { StatusPedido } from "@/types/bot";

export const STATUS_PEDIDO: StatusPedido[] = [
  "PENDENTE",
  "EM_PREPARO",
  "SAIU_PARA_ENTREGA",
  "ENTREGUE",
  "CANCELADO",
];

export function ehStatusValido(valor: string): valor is StatusPedido {
  return STATUS_PEDIDO.includes(valor as StatusPedido);
}

/**
 * Cria o pedido confirmado (RF003/RN02) e já registra o status inicial em
 * HISTORICO_STATUS_PEDIDO para manter a rastreabilidade desde a origem.
 */
export async function criarPedido(entrada: {
  estabelecimentoId: number;
  telefoneCliente: string;
}): Promise<Pedido> {
  const pedido = await prisma.pedido.create({
    data: {
      estabelecimentoId: entrada.estabelecimentoId,
      telefoneCliente: entrada.telefoneCliente,
      status: "PENDENTE",
    },
  });

  await prisma.historicoStatusPedido.create({
    data: { pedidoId: pedido.id, statusAnterior: "NOVO", statusNovo: "PENDENTE" },
  });

  return pedido;
}

/** Pedido mais recente do cliente no estabelecimento (usado no estado PEDIDO_CONFIRMADO). */
export async function obterPedidoAtual(
  estabelecimentoId: number,
  telefoneCliente: string,
): Promise<Pedido | null> {
  return prisma.pedido.findFirst({
    where: { estabelecimentoId, telefoneCliente },
    orderBy: { confirmadoEm: "desc" },
  });
}

export async function obterPedido(pedidoId: number): Promise<Pedido | null> {
  return prisma.pedido.findUnique({ where: { id: pedidoId } });
}

/**
 * Atualiza o status do pedido (RF004/RF005) gravando o histórico da mudança.
 * Sem mudança real, não cria registro duplicado no histórico.
 */
export async function atualizarStatus(pedidoId: number, statusNovo: StatusPedido): Promise<Pedido> {
  const atual = await prisma.pedido.findUnique({ where: { id: pedidoId } });

  if (!atual) throw new Error(`Pedido #${pedidoId} não encontrado`);
  if (atual.status === statusNovo) return atual;

  const [pedido] = await prisma.$transaction([
    prisma.pedido.update({ where: { id: pedidoId }, data: { status: statusNovo } }),
    prisma.historicoStatusPedido.create({
      data: { pedidoId, statusAnterior: atual.status, statusNovo },
    }),
  ]);

  return pedido;
}
