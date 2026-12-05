import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { detalheDoErro, registrarErro } from "@/services/erros.service";
import { obterEstabelecimentoAtivo } from "@/services/estabelecimentos.service";
import { desdePeriodo, ehPeriodo, type Periodo } from "@/utils/periodo";

type TipoRelatorio = "mensagens" | "pedidos" | "conversas";

const TIPOS: TipoRelatorio[] = ["mensagens", "pedidos", "conversas"];
const LIMITE_LINHAS = 5000;

/** Excel pt-BR abre CSV com ponto e vírgula sem pedir configuração. */
const SEPARADOR = ";";

function ehTipo(valor: string | null): valor is TipoRelatorio {
  return valor !== null && TIPOS.includes(valor as TipoRelatorio);
}

function campo(valor: unknown): string {
  const texto = valor === null || valor === undefined ? "" : String(valor);
  const escapado = texto.replace(/"/g, '""');

  return /[";\r\n]/.test(escapado) ? `"${escapado}"` : escapado;
}

function linha(valores: unknown[]): string {
  return valores.map(campo).join(SEPARADOR);
}

function formatarDataHora(data: Date): string {
  return data.toLocaleString("pt-BR", { hour12: false });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const tipoParam = searchParams.get("tipo");
  const periodoParam = searchParams.get("periodo");

  const tipo: TipoRelatorio = ehTipo(tipoParam) ? tipoParam : "mensagens";
  const periodo: Periodo = ehPeriodo(periodoParam) ? periodoParam : "semana";
  const desde = desdePeriodo(periodo);

  try {
    const estabelecimento = await obterEstabelecimentoAtivo();
    const filtroEstabelecimento = estabelecimento
      ? { estabelecimentoId: estabelecimento.id }
      : undefined;

    let cabecalho: string[] = [];
    let linhas: unknown[][] = [];

    if (tipo === "mensagens") {
      const mensagens = await prisma.mensagem.findMany({
        where: { criadaEm: { gte: desde } },
        orderBy: { criadaEm: "asc" },
        take: LIMITE_LINHAS,
        include: { usuario: { select: { telefone: true, nome: true } } },
      });

      cabecalho = ["id", "data_hora", "direcao", "telefone", "nome", "texto"];
      linhas = mensagens.map((mensagem) => [
        mensagem.id,
        formatarDataHora(mensagem.criadaEm),
        mensagem.direcao,
        mensagem.usuario.telefone,
        mensagem.usuario.nome,
        mensagem.texto,
      ]);
    }

    if (tipo === "pedidos") {
      const pedidos = await prisma.pedido.findMany({
        where: { confirmadoEm: { gte: desde }, ...filtroEstabelecimento },
        orderBy: { confirmadoEm: "asc" },
        take: LIMITE_LINHAS,
        include: { historico: { orderBy: { dataHora: "asc" } } },
      });

      cabecalho = [
        "id",
        "telefone_cliente",
        "status",
        "confirmado_em",
        "atualizado_em",
        "historico",
      ];
      linhas = pedidos.map((pedido) => [
        pedido.id,
        pedido.telefoneCliente,
        pedido.status,
        formatarDataHora(pedido.confirmadoEm),
        formatarDataHora(pedido.atualizadoEm),
        pedido.historico
          .map(
            (item) =>
              `${item.statusAnterior}->${item.statusNovo} (${formatarDataHora(item.dataHora)})`,
          )
          .join(" | "),
      ]);
    }

    if (tipo === "conversas") {
      const conversas = await prisma.conversa.findMany({
        where: { ultimaInteracao: { gte: desde }, ...filtroEstabelecimento },
        orderBy: { ultimaInteracao: "asc" },
        take: LIMITE_LINHAS,
      });

      cabecalho = ["id", "telefone_cliente", "estado_atual", "ultima_interacao", "criada_em"];
      linhas = conversas.map((conversa) => [
        conversa.id,
        conversa.telefoneCliente,
        conversa.estadoAtual,
        formatarDataHora(conversa.ultimaInteracao),
        formatarDataHora(conversa.criadaEm),
      ]);
    }

    const csv = `\uFEFF${[linha(cabecalho), ...linhas.map(linha)].join("\r\n")}\r\n`;
    const dataArquivo = new Date().toISOString().slice(0, 10);

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="aero-${tipo}-${periodo}-${dataArquivo}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (erro) {
    await registrarErro({
      origem: "api/relatorios",
      mensagem: "Falha ao exportar relatório",
      detalhe: detalheDoErro(erro),
    });
    return NextResponse.json({ erro: "Falha ao exportar relatório" }, { status: 500 });
  }
}
