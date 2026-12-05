// Semeia o modelo completo com um plano, um estabelecimento e a configuração do bot.
// Idempotente: rodar novamente não duplica registros.
//
// Uso: npm run seed

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const MENSAGEM_BOAS_VINDAS =
  "AERO - Assistente Eletrônico de Respostas Otimizadas\n\n" +
  "Olá! Recebemos sua mensagem e estamos aqui para te ajudar.\n\n" +
  "Acesse nosso cardápio pelo link abaixo, escolha o que deseja e " +
  'responda "confirmar" quando estiver pronto para fazer seu pedido.\n\n' +
  "Link do Cardápio: {{link_cardapio}}\n\n" +
  "Caso não queira fazer um pedido agora, é só nos avisar!";

const MENSAGEM_CONFIRMACAO =
  "Pedido recebido com sucesso!\n\n" +
  "Seu pedido foi registrado e o estabelecimento já foi notificado.\n" +
  "Assim que houver uma atualização, te avisamos aqui mesmo!\n\n" +
  "Para acompanhar o status, basta continuar conversando neste chat.";

const MENSAGEM_INSTRUCAO =
  "Não consegui identificar sua confirmação.\n\n" +
  "Para confirmar seu pedido, responda com uma das opções:\n" +
  "confirmar | sim | quero | pedido\n\n" +
  "Ou acesse novamente o cardápio e revise sua escolha.";

const PALAVRAS_CONFIRMACAO = ["confirmar", "confirmo", "quero", "sim", "pedido", "fazer pedido"];

async function principal() {
  console.log("AERO — seed do modelo completo");

  let plano = await prisma.plano.findFirst({ where: { nome: "Essencial" } });
  if (!plano) {
    plano = await prisma.plano.create({
      data: { nome: "Essencial", valorMensal: "89.90" },
    });
    console.log(`  + Plano criado (#${plano.id} · ${plano.nome})`);
  } else {
    console.log(`  = Plano existente (#${plano.id} · ${plano.nome})`);
  }

  let estabelecimento = await prisma.estabelecimento.findFirst({
    where: { nome: "AERO Demo" },
  });
  if (!estabelecimento) {
    estabelecimento = await prisma.estabelecimento.create({
      data: {
        planoId: plano.id,
        nome: "AERO Demo",
        telefoneProprietario: process.env.TELEFONE_PROPRIETARIO ?? "5511999999999",
        linkCardapio: process.env.LINK_CARDAPIO ?? "https://exemplo.com/cardapio",
      },
    });
    console.log(`  + Estabelecimento criado (#${estabelecimento.id} · ${estabelecimento.nome})`);
  } else {
    console.log(`  = Estabelecimento existente (#${estabelecimento.id} · ${estabelecimento.nome})`);
  }

  const configuracao = await prisma.configuracaoBot.upsert({
    where: { estabelecimentoId: estabelecimento.id },
    update: {},
    create: {
      estabelecimentoId: estabelecimento.id,
      mensagemBoasVindas: MENSAGEM_BOAS_VINDAS,
      mensagemConfirmacao: MENSAGEM_CONFIRMACAO,
      mensagemInstrucao: MENSAGEM_INSTRUCAO,
      palavrasConfirmacao: PALAVRAS_CONFIRMACAO,
      tempoExpiracaoMinutos: 60,
    },
  });
  console.log(`  + Configuração do bot garantida (#${configuracao.id}, timeout 60 min)`);

  const [planos, estabelecimentos, configuracoes] = await Promise.all([
    prisma.plano.count(),
    prisma.estabelecimento.count(),
    prisma.configuracaoBot.count(),
  ]);

  console.log(
    `Totais: ${planos} plano(s), ${estabelecimentos} estabelecimento(s), ${configuracoes} configuração(ões).`,
  );
}

try {
  await principal();
} catch (erro) {
  console.error("Falha no seed:", erro.message);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
