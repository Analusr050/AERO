import { prisma } from "@/lib/prisma";

export interface EntradaErro {
  origem: string;
  mensagem: string;
  detalhe?: string;
}

export function detalheDoErro(erro: unknown): string {
  if (erro instanceof Error) return erro.stack ?? erro.message;
  return String(erro);
}

/**
 * Registra a falha em LOG_ERROS para auditoria. Nunca propaga erro: se o banco
 * estiver indisponível, resta o console.
 */
export async function registrarErro(entrada: EntradaErro): Promise<void> {
  console.error(`[AERO][${entrada.origem}] ${entrada.mensagem}`, entrada.detalhe ?? "");

  try {
    await prisma.logErro.create({
      data: {
        origem: entrada.origem,
        mensagem: entrada.mensagem.slice(0, 2000),
        detalhe: entrada.detalhe ? entrada.detalhe.slice(0, 4000) : null,
      },
    });
  } catch (falha) {
    console.error("[AERO] Não foi possível gravar em LOG_ERROS:", falha);
  }
}
