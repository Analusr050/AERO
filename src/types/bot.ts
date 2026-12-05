// Ana Luíza
// Implementar a estrutura da Máquina de Estados (State Engine) para controlar etapas do chat.
//
// Keyla Araújo
// Desenhar a árvore transicional de telas/menus (Inicial -> Link Enviado -> Pedido Confirmado).
//
// Os três estados seguem a Documentação Técnica (item 2.1) e são gravados em
// CONVERSAS.estado_atual. Os nomes antigos (INICIO/SELECAO/CONFIRMACAO) continuam
// aceitos por normalizarEstado() para não quebrar dados já gravados.

export type EstadoChat = "INICIAL" | "LINK_ENVIADO" | "PEDIDO_CONFIRMADO";

export type AcaoBot =
  | "ENVIAR_SAUDACAO"
  | "CONFIRMAR_PEDIDO"
  | "INSTRUCAO_INVALIDA"
  | "STATUS_PEDIDO"
  | "SESSAO_EXPIRADA"
  | "TIPO_NAO_SUPORTADO";

export type StatusPedido =
  | "PENDENTE"
  | "EM_PREPARO"
  | "SAIU_PARA_ENTREGA"
  | "ENTREGUE"
  | "CANCELADO";

/** Botão de resposta rápida exibido no WhatsApp (máx. 3 por mensagem, título até 20 caracteres). */
export interface BotaoResposta {
  /** Identificador enviado de volta pelo WhatsApp (usamos uma palavra-chave do bot). */
  id: string;
  titulo: string;
}

export interface BotaoLink {
  titulo: string;
  url: string;
}

/** Mensagem que o bot deve enviar ao cliente. */
export interface MensagemSaida {
  tipo: "texto" | "botoes";
  texto: string;
  botoes?: BotaoResposta[];
  botaoLink?: BotaoLink;
}

export interface ContextoTransicao {
  telefoneCliente: string;
  mensagem: string;
  linkCardapio?: string;
  telefoneProprietario?: string;
}

export interface ResultadoTransicao {
  estadoAnterior: EstadoChat;
  proximoEstado: EstadoChat;
  /** Mensagens na ordem em que devem ser enviadas. */
  mensagens: MensagemSaida[];
  notificarProprietario?: {
    telefone: string;
    mensagem: string;
  };
  tipoAcao: AcaoBot;
  sessaoExpirada?: boolean;
}

export interface TransicaoDefinicao {
  de: EstadoChat;
  para: EstadoChat;
  condicao: string;
  descricao: string;
}

export interface ConfiguracaoBotAplicada {
  mensagemBoasVindas: string;
  mensagemConfirmacao: string;
  mensagemInstrucao: string;
  palavrasConfirmacao: string[];
  tempoExpiracaoMinutos: number;
}
