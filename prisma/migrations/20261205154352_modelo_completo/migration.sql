-- CreateTable
CREATE TABLE "Plano" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "valorMensal" DECIMAL(10,2) NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Plano_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Estabelecimento" (
    "id" SERIAL NOT NULL,
    "planoId" INTEGER NOT NULL,
    "nome" TEXT NOT NULL,
    "telefoneProprietario" TEXT NOT NULL,
    "linkCardapio" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Estabelecimento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConfiguracaoBot" (
    "id" SERIAL NOT NULL,
    "estabelecimentoId" INTEGER NOT NULL,
    "mensagemBoasVindas" TEXT NOT NULL,
    "mensagemConfirmacao" TEXT NOT NULL,
    "mensagemInstrucao" TEXT NOT NULL,
    "palavrasConfirmacao" TEXT[],
    "tempoExpiracaoMinutos" INTEGER NOT NULL DEFAULT 60,

    CONSTRAINT "ConfiguracaoBot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Conversa" (
    "id" SERIAL NOT NULL,
    "estabelecimentoId" INTEGER NOT NULL,
    "telefoneCliente" TEXT NOT NULL,
    "estadoAtual" TEXT NOT NULL DEFAULT 'INICIAL',
    "ultimaInteracao" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Conversa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Pedido" (
    "id" SERIAL NOT NULL,
    "estabelecimentoId" INTEGER NOT NULL,
    "telefoneCliente" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDENTE',
    "confirmadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Pedido_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LogConversa" (
    "id" SERIAL NOT NULL,
    "conversaId" INTEGER NOT NULL,
    "estadoAnterior" TEXT NOT NULL,
    "estadoNovo" TEXT NOT NULL,
    "dataHora" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LogConversa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HistoricoStatusPedido" (
    "id" SERIAL NOT NULL,
    "pedidoId" INTEGER NOT NULL,
    "statusAnterior" TEXT NOT NULL,
    "statusNovo" TEXT NOT NULL,
    "dataHora" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HistoricoStatusPedido_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Estabelecimento_planoId_idx" ON "Estabelecimento"("planoId");

-- CreateIndex
CREATE UNIQUE INDEX "ConfiguracaoBot_estabelecimentoId_key" ON "ConfiguracaoBot"("estabelecimentoId");

-- CreateIndex
CREATE INDEX "Conversa_ultimaInteracao_idx" ON "Conversa"("ultimaInteracao");

-- CreateIndex
CREATE INDEX "Conversa_estadoAtual_idx" ON "Conversa"("estadoAtual");

-- CreateIndex
CREATE UNIQUE INDEX "Conversa_estabelecimentoId_telefoneCliente_key" ON "Conversa"("estabelecimentoId", "telefoneCliente");

-- CreateIndex
CREATE INDEX "Pedido_estabelecimentoId_status_idx" ON "Pedido"("estabelecimentoId", "status");

-- CreateIndex
CREATE INDEX "Pedido_telefoneCliente_confirmadoEm_idx" ON "Pedido"("telefoneCliente", "confirmadoEm");

-- CreateIndex
CREATE INDEX "Pedido_confirmadoEm_idx" ON "Pedido"("confirmadoEm");

-- CreateIndex
CREATE INDEX "LogConversa_conversaId_dataHora_idx" ON "LogConversa"("conversaId", "dataHora");

-- CreateIndex
CREATE INDEX "HistoricoStatusPedido_pedidoId_dataHora_idx" ON "HistoricoStatusPedido"("pedidoId", "dataHora");

-- AddForeignKey
ALTER TABLE "Estabelecimento" ADD CONSTRAINT "Estabelecimento_planoId_fkey" FOREIGN KEY ("planoId") REFERENCES "Plano"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConfiguracaoBot" ADD CONSTRAINT "ConfiguracaoBot_estabelecimentoId_fkey" FOREIGN KEY ("estabelecimentoId") REFERENCES "Estabelecimento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conversa" ADD CONSTRAINT "Conversa_estabelecimentoId_fkey" FOREIGN KEY ("estabelecimentoId") REFERENCES "Estabelecimento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pedido" ADD CONSTRAINT "Pedido_estabelecimentoId_fkey" FOREIGN KEY ("estabelecimentoId") REFERENCES "Estabelecimento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LogConversa" ADD CONSTRAINT "LogConversa_conversaId_fkey" FOREIGN KEY ("conversaId") REFERENCES "Conversa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HistoricoStatusPedido" ADD CONSTRAINT "HistoricoStatusPedido_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
