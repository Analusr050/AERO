import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { TEMPO_EXPIRACAO_PADRAO } from "@/services/configuracoes.service";
import { detalheDoErro, registrarErro } from "@/services/erros.service";
import { obterEstabelecimentoAtivo } from "@/services/estabelecimentos.service";
import { desdePeriodo, ehPeriodo, type Periodo } from "@/utils/periodo";

interface Bucket {
  rotulo: string;
  inicio: Date;
  fim: Date;
}

/** Intervalos do gráfico: 3h (hoje), 1 dia (semana/mês). */
function criarBuckets(periodo: Periodo, desde: Date): Bucket[] {
  const buckets: Bucket[] = [];

  if (periodo === "hoje") {
    const base = new Date(desde);
    for (let hora = 0; hora < 24; hora += 3) {
      const inicio = new Date(base);
      inicio.setHours(hora, 0, 0, 0);
      const fim = new Date(base);
      fim.setHours(hora + 3, 0, 0, 0);
      buckets.push({ rotulo: `${String(hora).padStart(2, "0")}h`, inicio, fim });
    }
    return buckets;
  }

  const totalDias = periodo === "semana" ? 7 : 30;

  for (let indice = 0; indice < totalDias; indice += 1) {
    const inicio = new Date(desde);
    inicio.setDate(inicio.getDate() + indice);
    const fim = new Date(inicio);
    fim.setDate(fim.getDate() + 1);

    buckets.push({
      rotulo: inicio.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }),
      inicio,
      fim,
    });
  }

  return buckets;
}

function indiceDoBucket(periodo: Periodo, desde: Date, data: Date): number {
  if (periodo === "hoje") return Math.floor(data.getHours() / 3);

  const umDia = 24 * 60 * 60 * 1000;
  const inicioMensagem = new Date(data);
  inicioMensagem.setHours(0, 0, 0, 0);

  return Math.floor((inicioMensagem.getTime() - desde.getTime()) / umDia);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const periodoParam = searchParams.get("periodo");
  const periodo: Periodo = ehPeriodo(periodoParam) ? periodoParam : "semana";

  const desde = desdePeriodo(periodo);
  const estabelecimento = await obterEstabelecimentoAtivo();
  const tempoExpiracao =
    estabelecimento?.configuracao.tempoExpiracaoMinutos ?? TEMPO_EXPIRACAO_PADRAO;
  const limiteAtividade = new Date(Date.now() - tempoExpiracao * 60_000);
  const filtroEstabelecimento = estabelecimento
    ? { estabelecimentoId: estabelecimento.id }
    : undefined;

  try {
    // Mensagem não tem vínculo com estabelecimento no modelo acordado, então o
    // volume do gráfico considera toda a tabela (histórico de um único tenant).
    const [mensagens, pedidos, conversas, porStatus, conversasAtivas] = await Promise.all([
      prisma.mensagem.findMany({
        where: { criadaEm: { gte: desde } },
        select: { criadaEm: true, direcao: true },
      }),
      prisma.pedido.findMany({
        where: { confirmadoEm: { gte: desde }, ...filtroEstabelecimento },
        orderBy: { confirmadoEm: "desc" },
        take: 40,
      }),
      prisma.conversa.findMany({
        where: { ultimaInteracao: { gte: desde }, ...filtroEstabelecimento },
        orderBy: { ultimaInteracao: "desc" },
        take: 40,
      }),
      prisma.pedido.groupBy({
        by: ["status"],
        where: filtroEstabelecimento,
        _count: { _all: true },
      }),
      prisma.conversa.count({
        where: {
          ultimaInteracao: { gte: limiteAtividade },
          estadoAtual: { not: "INICIAL" },
          ...filtroEstabelecimento,
        },
      }),
    ]);

    const buckets = criarBuckets(periodo, desde).map((bucket) => ({
      rotulo: bucket.rotulo,
      recebidas: 0,
      enviadas: 0,
    }));

    for (const mensagem of mensagens) {
      const indice = indiceDoBucket(periodo, desde, mensagem.criadaEm);
      if (indice < 0 || indice >= buckets.length) continue;
      if (mensagem.direcao === "RECEBIDA") buckets[indice].recebidas += 1;
      else buckets[indice].enviadas += 1;
    }

    const recebidas = mensagens.filter((m) => m.direcao === "RECEBIDA").length;
    const enviadas = mensagens.filter((m) => m.direcao === "ENVIADA").length;
    const pendentes = pedidos.filter(
      (pedido) => pedido.status !== "ENTREGUE" && pedido.status !== "CANCELADO",
    ).length;

    return NextResponse.json({
      periodo,
      desde: desde.toISOString(),
      kpis: {
        atendimentos: conversas.length,
        conversasAtivas,
        recebidas,
        enviadas,
        pedidos: pedidos.length,
        pendentes,
      },
      serie: buckets,
      pedidos: pedidos.map((pedido) => ({
        id: pedido.id,
        telefoneCliente: pedido.telefoneCliente,
        status: pedido.status,
        confirmadoEm: pedido.confirmadoEm.toISOString(),
      })),
      conversas: conversas.map((conversa) => ({
        telefoneCliente: conversa.telefoneCliente,
        estadoAtual: conversa.estadoAtual,
        ultimaInteracao: conversa.ultimaInteracao.toISOString(),
      })),
      pedidosPorStatus: porStatus.map((linha) => ({
        status: linha.status,
        total: linha._count._all,
      })),
      tempoExpiracaoMinutos: tempoExpiracao,
      atualizadoEm: new Date().toISOString(),
    });
  } catch (erro) {
    await registrarErro({
      origem: "api/dashboard",
      mensagem: "Falha ao calcular métricas",
      detalhe: detalheDoErro(erro),
    });
    return NextResponse.json({ erro: "Falha ao calcular métricas" }, { status: 500 });
  }
}
