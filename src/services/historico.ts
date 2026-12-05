import type { Mensagem, Usuario } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type MensagemComUsuario = Mensagem & {
  usuario: Pick<Usuario, "telefone" | "nome">;
};

export interface MensagemHistorico {
  id: number;
  telefone: string;
  nome: string | null;
  direcao: "RECEBIDA" | "ENVIADA";
  texto: string;
  criadaEm: string;
}

export interface ResultadoRegistro {
  mensagem: Mensagem | null;
  /** true quando a Meta reenviou um evento já gravado (whatsappId repetido). */
  duplicada: boolean;
}

/**
 * Garante que exista um usuário para o telefone informado.
 * O nome só é atualizado quando uma fonte confiável o envia.
 */
async function garantirUsuario(telefone: string, nome?: string | null) {
  return prisma.usuario.upsert({
    where: { telefone },
    update: nome ? { nome } : {},
    create: { telefone, nome: nome ?? null },
  });
}

function ehViolacaoDeUnicidade(erro: unknown): boolean {
  return typeof erro === "object" && erro !== null && (erro as { code?: string }).code === "P2002";
}

/**
 * Grava uma mensagem no histórico. Erros de banco são registrados no console e
 * não interrompem o atendimento.
 */
async function registrar(
  telefone: string,
  direcao: "RECEBIDA" | "ENVIADA",
  texto: string,
  whatsappId?: string | null,
): Promise<ResultadoRegistro> {
  try {
    const usuario = await garantirUsuario(telefone);

    const mensagem = await prisma.mensagem.create({
      data: {
        usuarioId: usuario.id,
        direcao,
        texto,
        whatsappId: whatsappId ?? null,
      },
    });

    return { mensagem, duplicada: false };
  } catch (erro) {
    // A Meta pode reenviar o mesmo evento: o unique de whatsappId barra a
    // duplicidade e sinaliza para o webhook não processar duas vezes.
    if (whatsappId && ehViolacaoDeUnicidade(erro)) {
      const existente = await prisma.mensagem
        .findUnique({ where: { whatsappId } })
        .catch(() => null);
      return { mensagem: existente, duplicada: true };
    }

    console.error(`[AERO] Falha ao registrar mensagem ${direcao} de ${telefone}:`, erro);
    return { mensagem: null, duplicada: false };
  }
}

export function registrarMensagemRecebida(
  telefone: string,
  texto: string,
  whatsappId?: string,
): Promise<ResultadoRegistro> {
  return registrar(telefone, "RECEBIDA", texto, whatsappId);
}

export function registrarMensagemEnviada(
  telefone: string,
  texto: string,
): Promise<Mensagem | null> {
  return registrar(telefone, "ENVIADA", texto).then((resultado) => resultado.mensagem);
}

export function paraMensagemHistorico(mensagem: MensagemComUsuario): MensagemHistorico {
  return {
    id: mensagem.id,
    telefone: mensagem.usuario.telefone,
    nome: mensagem.usuario.nome,
    direcao: mensagem.direcao,
    texto: mensagem.texto,
    criadaEm: mensagem.criadaEm.toISOString(),
  };
}
