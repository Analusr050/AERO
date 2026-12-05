// Ana Luíza
// Criar parser simplificado para extrair remetente e texto do payload JSON do WhatsApp.
//
// Keyla Araújo
// Definir contrato do JSON de mensagens do MVP (saudação, opções e despedida).

export interface MensagemTextoPayload {
  messaging_product: "whatsapp";
  to: string;
  type: "text";
  text: {
    body: string;
  };
}

export interface ContratoMensagensMVP {
  saudacao: string;
  menuOpcoes: string;
  despedida: string;
  opcaoInvalida: string;
}

export interface WhatsAppTextoRecebido {
  body: string;
}

/** Clique em botão de resposta rápida. */
export interface WhatsAppBotaoRespondido {
  id: string;
  title: string;
}

/** Item escolhido em uma lista interativa. */
export interface WhatsAppItemListaRespondido {
  id: string;
  title: string;
  description?: string;
}

export interface WhatsAppRespostaInterativa {
  type: "button_reply" | "list_reply";
  button_reply?: WhatsAppBotaoRespondido;
  list_reply?: WhatsAppItemListaRespondido;
}

export interface WhatsAppMensagem {
  from: string;
  id: string;
  timestamp: string;
  type: "text" | "image" | "audio" | "document" | "interactive" | "button" | "sticker";
  text?: WhatsAppTextoRecebido;
  interactive?: WhatsAppRespostaInterativa;
  button?: { text: string; payload: string };
}

export interface WhatsAppMetadata {
  display_phone_number: string;
  phone_number_id: string;
}

export interface WhatsAppValue {
  messaging_product: "whatsapp";
  metadata: WhatsAppMetadata;
  messages?: WhatsAppMensagem[];
}

export interface WhatsAppChange {
  value: WhatsAppValue;
  field: "messages";
}

export interface WhatsAppEntry {
  id: string;
  changes: WhatsAppChange[];
}

export interface WhatsAppWebhookPayload {
  object: "whatsapp_business_account";
  entry: WhatsAppEntry[];
}

/** Classificação da entrada usada pela máquina de estados. */
export type TipoMensagemRecebida = "texto" | "interativo" | "nao_suportado";

export interface DadosMensagemRecebida {
  remetente: string;
  texto: string;
  mensagemId: string;
  timestamp: string;
  tipo: TipoMensagemRecebida;
  /** Tipo original informado pela Meta (text, audio, image, sticker…). */
  tipoOriginal: string;
  statusPedido?: string;
}
