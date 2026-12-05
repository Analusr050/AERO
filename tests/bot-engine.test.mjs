// Ana Luíza
// Implementar a estrutura da Máquina de Estados (State Engine) para controlar etapas do chat.
//
// Keyla Araújo
// Desenhar a árvore transicional de telas/menus (Início -> Seleção -> Confirmação).
//
// Cobre: fluxo básico pelo webhook, persistência em CONVERSAS/LOGS_CONVERSAS,
// reset por inatividade (RN03) e confirmação por clique em botão interativo.

import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";

const BASE_URL = process.env.WEBHOOK_URL ?? "http://localhost:3000/api/webhook";
const prisma = new PrismaClient();

const TELEFONES = [
  `5511980${Date.now().toString().slice(-6)}`,
  `5511981${Date.now().toString().slice(-6)}`,
];

function criarPayload(telefone, texto) {
  return {
    object: "whatsapp_business_account",
    entry: [
      {
        id: "TEST_ENTRY",
        changes: [
          {
            field: "messages",
            value: {
              messaging_product: "whatsapp",
              metadata: {
                display_phone_number: "15550001234",
                phone_number_id: "PHONE_ID_TEST",
              },
              messages: [
                {
                  from: telefone,
                  id: `fsm_test_${Date.now()}_${Math.random().toString(36).substring(7)}`,
                  timestamp: String(Math.floor(Date.now() / 1000)),
                  type: "text",
                  text: { body: texto },
                },
              ],
            },
          },
        ],
      },
    ],
  };
}

function criarPayloadInterativo(telefone, id, title) {
  return {
    object: "whatsapp_business_account",
    entry: [
      {
        id: "TEST_ENTRY",
        changes: [
          {
            field: "messages",
            value: {
              messaging_product: "whatsapp",
              metadata: {
                display_phone_number: "15550001234",
                phone_number_id: "PHONE_ID_TEST",
              },
              messages: [
                {
                  from: telefone,
                  id: `fsm_btn_${Date.now()}_${Math.random().toString(36).substring(7)}`,
                  timestamp: String(Math.floor(Date.now() / 1000)),
                  type: "interactive",
                  interactive: {
                    type: "button_reply",
                    button_reply: { id, title },
                  },
                },
              ],
            },
          },
        ],
      },
    ],
  };
}

async function disparar(payload) {
  const resposta = await fetch(BASE_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const contentType = resposta.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    throw new Error(
      `Resposta da API em ${BASE_URL} nao e JSON (HTTP ${resposta.status}). Verifique se o servidor Next.js esta rodando.`,
    );
  }

  return { status: resposta.status, corpo: await resposta.json() };
}

async function ConversaDe(telefone) {
  return prisma.conversa.findFirst({ where: { telefoneCliente: telefone } });
}

async function rodarTestesFSM() {
  console.log("Testando Maquina de Estados atraves do Webhook...");

  // ---------- Fluxo básico + persistência ----------
  const telefone = TELEFONES[0];

  const r1 = await disparar(criarPayload(telefone, "Ola!"));
  assert.equal(r1.status, 200);
  assert.equal(r1.corpo.status, "recebido");
  console.log("Passo 1: INICIAL -> LINK_ENVIADO (saudacao entregue)");

  await new Promise((r) => setTimeout(r, 400));

  const r2 = await disparar(criarPayload(telefone, "qualquer coisa"));
  assert.equal(r2.status, 200);
  assert.equal(r2.corpo.status, "recebido");
  console.log("Passo 2: LINK_ENVIADO com entrada invalida (permanece)");

  await new Promise((r) => setTimeout(r, 400));

  const r3 = await disparar(criarPayload(telefone, "quero confirmar meu pedido"));
  assert.equal(r3.status, 200);
  assert.equal(r3.corpo.status, "recebido");
  console.log("Passo 3: LINK_ENVIADO -> PEDIDO_CONFIRMADO (pedido criado)");

  await new Promise((r) => setTimeout(r, 400));

  const r4 = await disparar(criarPayload(telefone, "status"));
  assert.equal(r4.status, 200);
  assert.equal(r4.corpo.status, "recebido");
  console.log("Passo 4: PEDIDO_CONFIRMADO (status retornado)");

  const conversa = await ConversaDe(telefone);
  assert.ok(conversa, "conversa deveria existir em CONVERSAS");
  assert.equal(conversa.estadoAtual, "PEDIDO_CONFIRMADO");
  console.log("  OK conversa persistida com estado PEDIDO_CONFIRMADO");

  const pedido = await prisma.pedido.findFirst({
    where: { telefoneCliente: telefone },
    include: { historico: true },
  });
  assert.ok(pedido, "pedido deveria existir em PEDIDOS");
  assert.equal(pedido.status, "PENDENTE");
  assert.ok(pedido.historico.length >= 1, "HISTORICO_STATUS_PEDIDO deveria ter registros");
  console.log(`  OK pedido #${pedido.id} criado com status PENDENTE`);

  const logs = await prisma.logConversa.findMany({ where: { conversaId: conversa.id } });
  assert.ok(logs.length >= 2, "LOGS_CONVERSAS deveria registrar as transicoes");
  console.log(`  OK ${logs.length} transicoes auditadas em LOGS_CONVERSAS`);

  // ---------- RN03: timeout de 60 minutos ----------
  await prisma.conversa.update({
    where: { id: conversa.id },
    data: { ultimaInteracao: new Date(Date.now() - 2 * 60 * 60 * 1000) },
  });

  const r5 = await disparar(criarPayload(telefone, "oi de novo"));
  assert.equal(r5.corpo.status, "recebido");

  const reset = await prisma.logConversa.findFirst({
    where: { conversaId: conversa.id, estadoNovo: "INICIAL" },
  });
  assert.ok(reset, "timeout deveria gravar transicao para INICIAL");
  assert.equal(reset.estadoAnterior, "PEDIDO_CONFIRMADO");
  console.log("  OK RN03: sessao resetada para INICIAL apos 60 min de inatividade");

  const aposTimeout = await ConversaDe(telefone);
  assert.equal(aposTimeout.estadoAtual, "LINK_ENVIADO");
  console.log("  OK conversa voltou ao fluxo com nova saudacao");

  // ---------- Clique em botão interativo ----------
  const telefoneBotao = TELEFONES[1];

  await disparar(criarPayload(telefoneBotao, "oi"));
  await new Promise((r) => setTimeout(r, 400));

  const botao = await disparar(
    criarPayloadInterativo(telefoneBotao, "confirmar", "Confirmar pedido"),
  );
  assert.equal(botao.corpo.status, "recebido");

  const pedidoBotao = await prisma.pedido.findFirst({
    where: { telefoneCliente: telefoneBotao },
  });
  assert.ok(pedidoBotao, "clique em botao deveria criar pedido");
  assert.equal(pedidoBotao.status, "PENDENTE");
  console.log("  OK botao interativo 'Confirmar pedido' reconhecido pela FSM");

  console.log("Todas as transicoes da Maquina de Estados foram executadas com sucesso.");
}

async function servidorNoAr() {
  try {
    const resposta = await fetch(BASE_URL.replace("/api/webhook", "/api/health"));
    return resposta.ok;
  } catch {
    return false;
  }
}

try {
  if (!(await servidorNoAr())) {
    throw new Error("servidor indisponivel");
  }
  await rodarTestesFSM();
} catch (err) {
  console.log(
    `Para rodar o teste com a API ligada: npm run dev em outro terminal. Detalhe: ${err.message}`,
  );
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
