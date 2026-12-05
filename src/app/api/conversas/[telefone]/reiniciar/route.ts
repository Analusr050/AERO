import { NextResponse } from "next/server";
import { normalizarEstado, obterConversa, registrarTransicao } from "@/services/conversas.service";
import { detalheDoErro, registrarErro } from "@/services/erros.service";
import { obterEstabelecimentoAtivo } from "@/services/estabelecimentos.service";

export async function POST(_request: Request, context: { params: Promise<{ telefone: string }> }) {
  const { telefone } = await context.params;

  if (!telefone) {
    return NextResponse.json({ erro: "Telefone não informado" }, { status: 400 });
  }

  const estabelecimento = await obterEstabelecimentoAtivo();

  if (!estabelecimento) {
    return NextResponse.json({ erro: "Nenhum estabelecimento cadastrado" }, { status: 404 });
  }

  try {
    const conversa = await obterConversa(estabelecimento.id, telefone);

    if (!conversa) {
      return NextResponse.json({ erro: "Conversa não encontrada" }, { status: 404 });
    }

    const estadoAnterior = normalizarEstado(conversa.estadoAtual);

    if (estadoAnterior === "INICIAL") {
      return NextResponse.json({
        reiniciada: false,
        estadoAtual: "INICIAL",
        mensagem: "A conversa já está no estado inicial.",
      });
    }

    const atualizada = await registrarTransicao(conversa.id, estadoAnterior, "INICIAL");

    return NextResponse.json({
      reiniciada: true,
      estadoAnterior,
      estadoAtual: normalizarEstado(atualizada.estadoAtual),
      telefoneCliente: atualizada.telefoneCliente,
    });
  } catch (erro) {
    await registrarErro({
      origem: "api/conversas",
      mensagem: `Falha ao reiniciar a sessão de ${telefone}`,
      detalhe: detalheDoErro(erro),
    });
    return NextResponse.json({ erro: "Falha ao reiniciar a sessão" }, { status: 500 });
  }
}
