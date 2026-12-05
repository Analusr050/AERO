import type { MensagemSaida } from "@/types/bot";

export interface ResultadoEnvioWhatsApp {
  sucesso: boolean;
  simulado?: boolean;
  resposta?: unknown;
  erro?: string;
}

const MOCK_PADRAO = "true";
const VERSAO_API = "v17.0";

/** Limites da WhatsApp Cloud API para mensagens interativas. */
const LIMITE_BOTOES = 3;
const LIMITE_TITULO_BOTAO = 20;
const LIMITE_CORPO_INTERATIVO = 1024;

function envioSimulado(): boolean {
  if (process.env.WHATSAPP_MOCK === MOCK_PADRAO) return true;
  return !process.env.WHATSAPP_TOKEN || !process.env.WHATSAPP_PHONE_ID;
}

function resumir(texto: string): string {
  return texto.replace(/\s+/g, " ").slice(0, 100);
}

/** Versão em texto puro usada quando a interativa não cabe nos limites da Meta. */
export function montarFallbackTexto(mensagem: MensagemSaida): string {
  const linhas = [mensagem.texto];
  const opcoes = [
    ...(mensagem.botoes ?? []).map((botao) => botao.titulo),
    ...(mensagem.botaoLink ? [mensagem.botaoLink.titulo] : []),
  ];

  if (opcoes.length > 0) {
    linhas.push("", ...opcoes.map((opcao) => `• ${opcao}`));
  }

  if (mensagem.botaoLink) {
    linhas.push("", mensagem.botaoLink.url);
  }

  return linhas.join("\n");
}

function cabeComoInterativa(mensagem: MensagemSaida): boolean {
  const botoes = mensagem.botoes ?? [];
  const totalBotoes = botoes.length + (mensagem.botaoLink ? 1 : 0);

  if (totalBotoes === 0 || totalBotoes > LIMITE_BOTOES) return false;
  if (mensagem.texto.length > LIMITE_CORPO_INTERATIVO) return false;
  if (botoes.some((botao) => botao.titulo.length > LIMITE_TITULO_BOTAO)) return false;
  if (mensagem.botaoLink) {
    if (mensagem.botaoLink.titulo.length > LIMITE_TITULO_BOTAO) return false;
    if (!/^https?:\/\//.test(mensagem.botaoLink.url)) return false;
  }

  return true;
}

function montarPayload(numeroDestino: string, mensagem: MensagemSaida): Record<string, unknown> {
  const base = { messaging_product: "whatsapp", to: numeroDestino };

  if (mensagem.tipo === "texto" || !cabeComoInterativa(mensagem)) {
    return {
      ...base,
      type: "text",
      text: { body: mensagem.tipo === "texto" ? mensagem.texto : montarFallbackTexto(mensagem) },
    };
  }

  const botoes: Record<string, unknown>[] = (mensagem.botoes ?? []).map((botao) => ({
    type: "reply",
    reply: { id: botao.id, title: botao.titulo },
  }));

  if (mensagem.botaoLink) {
    botoes.push({
      type: "cta_url",
      parameters: {
        display_text: mensagem.botaoLink.titulo,
        url: mensagem.botaoLink.url,
      },
    });
  }

  return {
    ...base,
    type: "interactive",
    interactive: {
      type: "button",
      body: { text: mensagem.texto },
      action: { buttons: botoes },
    },
  };
}

async function postar(payload: Record<string, unknown>): Promise<ResultadoEnvioWhatsApp> {
  const token = process.env.WHATSAPP_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_ID;

  try {
    const response = await fetch(`https://graph.facebook.com/${VERSAO_API}/${phoneId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const corpo = await response.json().catch(() => null);

    if (!response.ok) {
      console.error(`[AERO] WhatsApp API respondeu HTTP ${response.status}:`, corpo);
      return { sucesso: false, erro: `HTTP ${response.status}`, resposta: corpo };
    }

    return { sucesso: true, resposta: corpo };
  } catch (erro) {
    const mensagem = erro instanceof Error ? erro.message : String(erro);
    console.error("[AERO] Falha de rede ao enviar mensagem:", mensagem);
    return { sucesso: false, erro: mensagem };
  }
}

/** Envia qualquer mensagem do bot (texto ou interativa, com fallback). */
export async function enviarMensagem(
  numeroDestino: string,
  mensagem: MensagemSaida,
): Promise<ResultadoEnvioWhatsApp> {
  const payload = montarPayload(numeroDestino, mensagem);

  if (envioSimulado()) {
    const rotulo = payload.type === "interactive" ? "interativa" : "texto";
    console.log(
      `[AERO][MOCK] WhatsApp → ${numeroDestino} (${rotulo}): ${resumir(
        mensagem.tipo === "texto" ? mensagem.texto : montarFallbackTexto(mensagem),
      )}`,
    );
    return { sucesso: true, simulado: true };
  }

  return postar(payload);
}

/** Atalho mantido para mensagens simples (notificações e compatibilidade). */
export async function enviarMensagemWhatsApp(
  numeroDestino: string,
  texto: string,
): Promise<ResultadoEnvioWhatsApp> {
  return enviarMensagem(numeroDestino, { tipo: "texto", texto });
}
