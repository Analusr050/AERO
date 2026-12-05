-- CreateTable
CREATE TABLE "LogErro" (
    "id" SERIAL NOT NULL,
    "origem" TEXT NOT NULL,
    "mensagem" TEXT NOT NULL,
    "detalhe" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LogErro_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LogErro_criadoEm_idx" ON "LogErro"("criadoEm");

-- CreateIndex
CREATE INDEX "LogErro_origem_criadoEm_idx" ON "LogErro"("origem", "criadoEm");
