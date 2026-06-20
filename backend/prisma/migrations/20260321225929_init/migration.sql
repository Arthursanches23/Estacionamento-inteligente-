-- CreateTable
CREATE TABLE "Configuracao" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "precoHora" DOUBLE PRECISION NOT NULL DEFAULT 10.0,
    "tempoToleranciaMinutos" INTEGER NOT NULL DEFAULT 15,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Configuracao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Vaga" (
    "id" SERIAL NOT NULL,
    "numero" INTEGER NOT NULL,
    "ocupada" BOOLEAN NOT NULL DEFAULT false,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Vaga_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EventoVaga" (
    "id" SERIAL NOT NULL,
    "vagaId" INTEGER NOT NULL,
    "horaEntrada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "horaSaida" TIMESTAMP(3),
    "tempoTotalMinutos" INTEGER,
    "valorCobrado" DOUBLE PRECISION,

    CONSTRAINT "EventoVaga_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Vaga_numero_key" ON "Vaga"("numero");

-- AddForeignKey
ALTER TABLE "EventoVaga" ADD CONSTRAINT "EventoVaga_vagaId_fkey" FOREIGN KEY ("vagaId") REFERENCES "Vaga"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
