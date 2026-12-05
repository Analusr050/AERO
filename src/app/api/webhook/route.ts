// Ana Luíza
// Ligar o recebimento do Webhook ao envio de resposta automática de volta ao número do remetente.
// Implementar a estrutura da Máquina de Estados (State Engine) para controlar etapas do chat.

import { NextResponse } from "next/server";
import { consumirLimite } from "@/lib/rate-limit";
import { processarAtendimento } from "@/services/bot.service";
import { detalheDoErro, registrarErro } from "@/services/erros.service";
import { obterEstabelecimentoAtivo } from "@/services/estabelecimentos.service";
import { registrarMensagemEnviada, registrarMensagemRecebida } from "@/services/historico";
import { enviarMensagem } from "@/services/whatsapp";
import type { MensagemSaida } from "@/types/bot";
import type { DadosMensagemRecebida, WhatsAppWebhookPayload } from "@/types/whatsapp";
import { assinaturaValida } from "@/utils/hmac";
import { ehPayloadValido, parsearPayloadWebhook } from "@/utils/webhook-parser";

const LIMITE_REQUISICOES_PADRAO = 120;
const JANELA_LIMITE_PADRAO_MS = 60_000;

function inteiroDoAmbiente(valor: string | undefined, padrao: number): number {
  const numero = Number.parseInt(valor ?? "", 10);
  return Number.isFinite(numero) && numero > 0 ? numero : padrao;
}

function ipDaRequisicao(request: Request): string {
  const encaminhado = request.headers.get("x-forwarded-for");
  if (encaminhado) return encaminhado.split(",")[0].trim();
  return request.headers.get("x-real-ip") ?? "local";
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  if (mode === "subscribe" && token === process.env.VERIFY_TOKEN) {
    return new NextResponse(challenge, { status: 200 });
  }
  return new NextResponse("Proibido", { status: 403 });
}

export async function POST(request: Request) {
  const ip = ipDaRequisicao(request);

  const limite = consumirLimite(
    `webhook:${ip}`,
    inteiroDoAmbiente(process.env.RATE_LIMIT_MAX, LIMITE_REQUISICOES_PADRAO),
    inteiroDoAmbiente(process.env.RATE_LIMIT_JANELA_MS, JANELA_LIMITE_PADRAO_MS),
  );

  if (!limite.permitido) {
    await registrarErro({
      origem: "webhook",
      mensagem: "Rate limit excedido",
      detalhe: `IP ${ip} bloqueado por ${limite.retryAfterSegundos}s`,
    });

    return NextResponse.json(
      { erro: "Muitas requisições. Tente novamente em instantes." },
      { status: 429, headers: { "Retry-After": String(limite.retryAfterSegundos) } },
    );
  }

  // A assinatura da Meta é calculada sobre o corpo bruto, então lemos o texto
  // antes de qualquer parse.
  const corpoBruto = await request.text();
  const segredo = process.env.WHATSAPP_APP_SECRET;

  if (segredo) {
    const assinatura = request.headers.get("x-hub-signature-256");

    if (!assinaturaValida(corpoBruto, assinatura, segredo)) {
      await registrarErro({
        origem: "webhook",
        mensagem: "Assinatura HMAC inválida",
        detalhe: `IP ${ip}`,
      });
      return NextResponse.json({ erro: "Assinatura inválida" }, { status: 401 });
    }
  }

  let payload: unknown;

  try {
    payload = JSON.parse(corpoBruto);
  } catch {
    await registrarErro({
      origem: "webhook",
      mensagem: "Body inválido (JSON malformado)",
      detalhe: `IP ${ip}`,
    });
    return NextResponse.json({ erro: "Body inválido" }, { status: 400 });
  }

  if (!ehPayloadValido(payload)) {
    return NextResponse.json({ status: "ignorado" }, { status: 200 });
  }

  const dados = parsearPayloadWebhook(payload as WhatsAppWebhookPayload);

  if (!dados) {
    return NextResponse.json({ status: "sem_mensagem_texto" }, { status: 200 });
  }

  // Mensagens sem texto entram no histórico com um marcador do tipo recebido.
  const textoRegistro = dados.texto || `[${dados.tipoOriginal}]`;

  const registro = await registrarMensagemRecebida(
    dados.remetente,
    textoRegistro,
    dados.mensagemId,
  );

  if (registro.duplicada) {
    return NextResponse.json({ status: "recebido", duplicado: true }, { status: 200 });
  }

  try {
    await processarEEnviar(dados);
  } catch (erro) {
    await registrarErro({
      origem: "webhook",
      mensagem: "Falha ao processar/responder mensagem",
      detalhe: detalheDoErro(erro),
    });
  }

  return NextResponse.json({ status: "recebido" }, { status: 200 });
}

async function enviarPara(telefone: string, mensagem: MensagemSaida): Promise<void> {
  await enviarMensagem(telefone, mensagem);
  await registrarMensagemEnviada(telefone, mensagem.texto);
}

async function processarEEnviar(dados: DadosMensagemRecebida): Promise<void> {
  const estabelecimento = await obterEstabelecimentoAtivo();

  if (!estabelecimento) {
    console.warn(
      "[AERO] Nenhum estabelecimento cadastrado — rode `npm run seed` para criar o atendimento padrão.",
    );
    return;
  }

  const resultado = await processarAtendimento({
    telefoneCliente: dados.remetente,
    texto: dados.texto,
    tipoMensagem: dados.tipo,
    estabelecimento,
  });

  for (const mensagem of resultado.mensagens) {
    await enviarPara(dados.remetente, mensagem);
  }

  if (resultado.notificarProprietario) {
    await enviarPara(resultado.notificarProprietario.telefone, {
      tipo: "texto",
      texto: resultado.notificarProprietario.mensagem,
    });
  }
}
