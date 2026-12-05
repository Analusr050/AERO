// Ana Luíza
// Apresentar ao professor a primeira versão do AERO respondendo mensagens ao vivo no celular.
//
// Keyla Araújo
// Demonstrar o fluxo de saudação e menu estático funcionando diretamente no WhatsApp.

const BASE_URL = process.env.WEBHOOK_URL ?? "http://localhost:3000/api/webhook";

function criarPayloadMensagem(telefone, texto) {
  return {
    object: "whatsapp_business_account",
    entry: [
      {
        id: "DEMO_ENTRY_ID",
        changes: [
          {
            field: "messages",
            value: {
              messaging_product: "whatsapp",
              metadata: {
                display_phone_number: "15550001234",
                phone_number_id: "PHONE_ID_DEMO",
              },
              messages: [
                {
                  from: telefone,
                  id: `demo_msg_${Date.now()}_${Math.random().toString(36).substring(7)}`,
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

async function enviarPassoDemonstracao(etapa, telefone, texto) {
  console.log(`[ETAPA] ${etapa}`);
  console.log(`Cliente: ${telefone}`);
  console.log(`Texto enviado: "${texto}"`);

  const payload = criarPayloadMensagem(telefone, texto);

  try {
    const inicio = Date.now();
    const resposta = await fetch(BASE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const tempoMs = Date.now() - inicio;

    const contentType = resposta.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) {
      const textoResposta = await resposta.text();
      console.log(`Status HTTP: ${resposta.status} (${tempoMs}ms)`);
      console.log(`Aviso: resposta nao e JSON (Content-Type: ${contentType}).`);
      if (resposta.status === 404) {
        console.log(
          "Servidor retornou 404. Verifique se o Next.js esta rodando em localhost:3000.",
        );
      } else {
        console.log(`Trecho recebido: ${textoResposta.substring(0, 120)}...`);
      }
      return;
    }

    const dados = await resposta.json();
    console.log(`Status HTTP: ${resposta.status} (${tempoMs}ms)`);
    console.log("Resposta da API:", dados);
  } catch (erro) {
    console.error("Falha ao conectar ao servidor:", erro.message);
    console.error("Certifique-se de que o servidor esta rodando com npm run dev em localhost:3000");
  }
}

async function executarDemonstracao() {
  console.log("AERO - Demonstracao Oficial do MVP (Mes 1)");
  console.log(`Servidor: ${BASE_URL}`);
  console.log(`Data e hora: ${new Date().toLocaleString("pt-BR")}`);

  const telefoneTeste = "5511999887766";

  await enviarPassoDemonstracao(
    "1. Primeiro Contato - Saudacao e Menu Estatico",
    telefoneTeste,
    "Ola, gostaria de fazer um pedido!",
  );
  await new Promise((r) => setTimeout(r, 600));

  await enviarPassoDemonstracao(
    "2. Tratamento de Entrada Invalida - Instrucao",
    telefoneTeste,
    "Tem como entregar em outro estado?",
  );
  await new Promise((r) => setTimeout(r, 600));

  await enviarPassoDemonstracao(
    "3. Confirmacao do Pedido - Registro e Notificacao",
    telefoneTeste,
    "Sim, quero confirmar meu pedido",
  );
  await new Promise((r) => setTimeout(r, 600));

  await enviarPassoDemonstracao(
    "4. Acompanhamento de Status - Verificacao",
    telefoneTeste,
    "Qual a situacao do meu pedido?",
  );

  console.log("Demonstracao concluida.");
  console.log("Acesse http://localhost:3000/historico para acompanhar o painel em tempo real.");
}

executarDemonstracao();
