import {
  MENSAGEM_CONFIRMACAO_PEDIDO,
  MENSAGEM_INSTRUCAO,
  PALAVRAS_CONFIRMACAO,
  SAUDACAO_AUTOMATICA,
} from "@/constants/bot-messages";
import { prisma } from "@/lib/prisma";
import type { ConfiguracaoBotAplicada } from "@/types/bot";

/** Padrão da Documentação Técnica (RN03): 60 minutos de inatividade. */
export const TEMPO_EXPIRACAO_PADRAO = 60;

const CONFIGURACAO_PADRAO: ConfiguracaoBotAplicada = {
  mensagemBoasVindas: SAUDACAO_AUTOMATICA,
  mensagemConfirmacao: MENSAGEM_CONFIRMACAO_PEDIDO,
  mensagemInstrucao: MENSAGEM_INSTRUCAO,
  palavrasConfirmacao: PALAVRAS_CONFIRMACAO,
  tempoExpiracaoMinutos: TEMPO_EXPIRACAO_PADRAO,
};

/**
 * Carrega CONFIGURACOES_BOT do banco. Campos vazios caem no padrão para que uma
 * configuração incompleta nunca deixe o bot sem resposta.
 */
export async function obterConfiguracao(
  estabelecimentoId: number,
): Promise<ConfiguracaoBotAplicada> {
  try {
    const configuracao = await prisma.configuracaoBot.findUnique({
      where: { estabelecimentoId },
    });

    if (!configuracao) return CONFIGURACAO_PADRAO;

    return {
      mensagemBoasVindas: configuracao.mensagemBoasVindas || CONFIGURACAO_PADRAO.mensagemBoasVindas,
      mensagemConfirmacao:
        configuracao.mensagemConfirmacao || CONFIGURACAO_PADRAO.mensagemConfirmacao,
      mensagemInstrucao: configuracao.mensagemInstrucao || CONFIGURACAO_PADRAO.mensagemInstrucao,
      palavrasConfirmacao:
        configuracao.palavrasConfirmacao.length > 0
          ? configuracao.palavrasConfirmacao
          : CONFIGURACAO_PADRAO.palavrasConfirmacao,
      tempoExpiracaoMinutos:
        configuracao.tempoExpiracaoMinutos > 0
          ? configuracao.tempoExpiracaoMinutos
          : TEMPO_EXPIRACAO_PADRAO,
    };
  } catch (erro) {
    console.error("[AERO] Falha ao carregar CONFIGURACOES_BOT, usando padrão:", erro);
    return CONFIGURACAO_PADRAO;
  }
}
