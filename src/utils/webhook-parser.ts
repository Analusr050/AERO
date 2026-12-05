// Ana Luíza
// Criar parser simplificado para extrair remetente e texto do payload JSON do WhatsApp.
// Adaptado para interpretar cliques em botões e listas interativas (Sprint 2).

import type {
  DadosMensagemRecebida,
  WhatsAppMensagem,
  WhatsAppWebhookPayload,
} from "@/types/whatsapp";

export function ehPayloadValido(payload: unknown): payload is WhatsAppWebhookPayload {
  if (!payload || typeof payload !== "object") return false;
  const p = payload as Record<string, unknown>;
  return p.object === "whatsapp_business_account" && Array.isArray(p.entry) && p.entry.length > 0;
}

/**
 * Traduz um clique interativo em texto. Usamos o título porque ele é escrito em
 * linguagem natural ("Confirmar pedido") e casa com as palavras de confirmação;
 * o id fica como alternativa quando o título não vier.
 */
function textoDeInterativo(mensagem: WhatsAppMensagem): string {
  const resposta = mensagem.interactive;
  if (!resposta) return "";

  const titulo = resposta.button_reply?.title ?? resposta.list_reply?.title ?? "";
  const id = resposta.button_reply?.id ?? resposta.list_reply?.id ?? "";

  return (titulo || id).trim();
}

export function parsearPayloadWebhook(
  payload: WhatsAppWebhookPayload,
): DadosMensagemRecebida | null {
  for (const entry of payload.entry) {
    for (const change of entry.changes) {
      const mensagens = change.value.messages;

      if (!mensagens || mensagens.length === 0) continue;

      for (const mensagem of mensagens) {
        const base = {
          remetente: mensagem.from,
          mensagemId: mensagem.id,
          timestamp: mensagem.timestamp,
          tipoOriginal: mensagem.type,
        };

        if (mensagem.type === "text" && mensagem.text?.body) {
          return { ...base, texto: mensagem.text.body.trim(), tipo: "texto" };
        }

        if (mensagem.type === "interactive") {
          return { ...base, texto: textoDeInterativo(mensagem), tipo: "interativo" };
        }

        // Resposta de botão de template (legado): payload é o identificador.
        if (mensagem.type === "button" && mensagem.button) {
          return {
            ...base,
            texto: (mensagem.button.payload || mensagem.button.text).trim(),
            tipo: "interativo",
          };
        }

        // Áudio, imagem, sticker, documento…: o texto fica vazio e a FSM responde
        // com uma orientação amigável, sem avançar o estado.
        return { ...base, texto: "", tipo: "nao_suportado" };
      }
    }
  }

  return null;
}
