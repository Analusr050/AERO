import { NextResponse } from "next/server";
import { montarMensagemStatus } from "@/constants/bot-messages";
import { detalheDoErro, registrarErro } from "@/services/erros.service";
import { registrarMensagemEnviada } from "@/services/historico";
import {
  atualizarStatus,
  ehStatusValido,
  obterPedido,
  STATUS_PEDIDO,
} from "@/services/pedidos.service";
import { enviarMensagem } from "@/services/whatsapp";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const pedidoId = Number.parseInt(id, 10);

  if (!Number.isInteger(pedidoId) || pedidoId <= 0) {
    return NextResponse.json({ erro: "Identificador de pedido inválido" }, { status: 400 });
  }

  let corpo: unknown;

  try {
    corpo = await request.json();
  } catch {
    return NextResponse.json({ erro: "Body inválido" }, { status: 400 });
  }

  const status = (corpo as { status?: unknown } | null)?.status;

  if (typeof status !== "string" || !ehStatusValido(status)) {
    return NextResponse.json({ erro: "Status inválido", aceitos: STATUS_PEDIDO }, { status: 400 });
  }

  const pedidoAtual = await obterPedido(pedidoId);

  if (!pedidoAtual) {
    return NextResponse.json({ erro: "Pedido não encontrado" }, { status: 404 });
  }

  try {
    const pedido = await atualizarStatus(pedidoId, status);

    // Avisa o cliente na mesma hora (caso de uso "Receber Notificação").
    if (pedido.status !== pedidoAtual.status) {
      const texto = montarMensagemStatus(pedido.status);
      await enviarMensagem(pedido.telefoneCliente, { tipo: "texto", texto });
      await registrarMensagemEnviada(pedido.telefoneCliente, texto);
    }

    return NextResponse.json({
      pedido: {
        id: pedido.id,
        telefoneCliente: pedido.telefoneCliente,
        status: pedido.status,
        confirmadoEm: pedido.confirmadoEm.toISOString(),
        atualizadoEm: pedido.atualizadoEm.toISOString(),
      },
    });
  } catch (erro) {
    await registrarErro({
      origem: "api/pedidos",
      mensagem: `Falha ao atualizar status do pedido #${pedidoId}`,
      detalhe: detalheDoErro(erro),
    });
    return NextResponse.json({ erro: "Falha ao atualizar o pedido" }, { status: 500 });
  }
}
