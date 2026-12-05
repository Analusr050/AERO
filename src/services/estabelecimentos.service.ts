import { prisma } from "@/lib/prisma";
import type { ConfiguracaoBotAplicada } from "@/types/bot";
import { obterConfiguracao } from "./configuracoes.service";

export interface EstabelecimentoAtivo {
  id: number;
  nome: string;
  telefoneProprietario: string;
  linkCardapio: string;
  configuracao: ConfiguracaoBotAplicada;
}

/**
 * Resolve o estabelecimento que está atendendo neste número do WhatsApp.
 *
 * O payload da Meta traz `metadata.phone_number_id`, mas o modelo acordado nos
 * documentos não guarda essa coluna; por isso o vínculo é feito por variável de
 * ambiente (`ESTABELECIMENTO_ID`), com fallback para o primeiro estabelecimento
 * cadastrado — o suficiente para operar com um único estabelecimento hoje.
 */
export async function obterEstabelecimentoAtivo(): Promise<EstabelecimentoAtivo | null> {
  const idInformado = Number.parseInt(process.env.ESTABELECIMENTO_ID ?? "", 10);

  try {
    const estabelecimento =
      Number.isFinite(idInformado) && idInformado > 0
        ? await prisma.estabelecimento.findUnique({ where: { id: idInformado } })
        : await prisma.estabelecimento.findFirst({ orderBy: { id: "asc" } });

    if (!estabelecimento) return null;

    return {
      id: estabelecimento.id,
      nome: estabelecimento.nome,
      telefoneProprietario: estabelecimento.telefoneProprietario,
      linkCardapio: estabelecimento.linkCardapio,
      configuracao: await obterConfiguracao(estabelecimento.id),
    };
  } catch (erro) {
    console.error("[AERO] Falha ao carregar o estabelecimento:", erro);
    return null;
  }
}
