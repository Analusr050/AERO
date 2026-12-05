// Keyla Araújo
// Realizar os primeiros testes reais enviando mensagens do celular pessoal para o bot.

const BASE_URL = process.env.WEBHOOK_URL ?? "http://localhost:3000/api/webhook";

function montarPayload(numeroRemetente, textoMensagem) {
  return {
    object: "whatsapp_business_account",
    entry: [
      {
        id: "ENTRY_ID_TESTE",
        changes: [
          {
            field: "messages",
            value: {
              messaging_product: "whatsapp",
              metadata: {
                display_phone_number: "15550001234",
                phone_number_id: "PHONE_NUMBER_ID_TESTE",
              },
              messages: [
                {
                  from: numeroRemetente,
                  id: `msg_${Date.now()}`,
                  timestamp: String(Math.floor(Date.now() / 1000)),
                  type: "text",
                  text: { body: textoMensagem },
                },
              ],
            },
          },
        ],
      },
    ],
  };
}

async function simularMensagem(label, numeroRemetente, textoMensagem) {
  console.log(`[TESTE] ${label}`);
  console.log(`De: ${numeroRemetente}`);
  console.log(`Texto: "${textoMensagem}"`);

  const payload = montarPayload(numeroRemetente, textoMensagem);

  try {
    const resposta = await fetch(BASE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const contentType = resposta.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) {
      console.log(`Status HTTP: ${resposta.status}`);
      console.log("Aviso: resposta do servidor nao e JSON.");
      return;
    }

    const corpo = await resposta.json();
    console.log(`Status HTTP: ${resposta.status}`);
    console.log("Resposta do servidor:", corpo);
  } catch (erro) {
    console.error("Falha na requisicao:", erro.message);
    console.error(`Certifique-se de que o servidor esta rodando em ${BASE_URL}`);
  }
}

async function rodarTestes() {
  console.log("AERO - Suite de Testes do Fluxo MVP");
  console.log(`Webhook URL: ${BASE_URL}`);
  console.log(`Data e hora: ${new Date().toLocaleString("pt-BR")}`);

  await simularMensagem(
    "Primeira mensagem - deve receber saudacao e link do cardapio",
    "5511991234567",
    "oi",
  );

  await new Promise((r) => setTimeout(r, 300));

  await simularMensagem(
    "Confirmacao de pedido - deve registrar e notificar proprietario",
    "5511991234567",
    "quero confirmar meu pedido",
  );

  await new Promise((r) => setTimeout(r, 300));

  await simularMensagem("Saudacao com novo numero", "5521988887777", "olá");

  await new Promise((r) => setTimeout(r, 300));

  await simularMensagem(
    'Confirmacao com "sim" - deve aceitar como confirmacao',
    "5521988887777",
    "sim",
  );

  await new Promise((r) => setTimeout(r, 300));

  await simularMensagem(
    "Saudacao - novo numero para testar palavra invalida",
    "5531977776666",
    "boa tarde",
  );

  await new Promise((r) => setTimeout(r, 300));

  await simularMensagem(
    "Palavra invalida - deve receber mensagem de instrucao",
    "5531977776666",
    "nao sei o que fazer",
  );

  await new Promise((r) => setTimeout(r, 300));

  console.log("[TESTE] Payload invalido - deve retornar status ignorado");
  try {
    const resposta = await fetch(BASE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ object: "outro_sistema", entry: [] }),
    });
    const corpo = await resposta.json();
    console.log(`Status HTTP: ${resposta.status}`);
    console.log("Resposta:", corpo);
  } catch (erro) {
    console.error("Erro no teste de payload invalido:", erro.message);
  }

  console.log("[TESTE] GET Webhook - Handshake de verificacao da Meta");
  const verifyToken = process.env.VERIFY_TOKEN ?? "meu_token_secreto";
  const urlHandshake = new URL(BASE_URL);
  urlHandshake.searchParams.set("hub.mode", "subscribe");
  urlHandshake.searchParams.set("hub.verify_token", verifyToken);
  urlHandshake.searchParams.set("hub.challenge", "challenge_12345");
  try {
    const resposta = await fetch(urlHandshake.toString(), { method: "GET" });
    const corpo = await resposta.text();
    console.log(`Status HTTP: ${resposta.status}`);
    console.log(`Challenge retornado: "${corpo}"`);
  } catch (erro) {
    console.error("Erro no handshake:", erro.message);
  }

  console.log("Todos os testes executados.");
}

rodarTestes();
