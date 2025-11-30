-- CreateTable
CREATE TABLE "CallRecord" (
    "id" TEXT NOT NULL,
    "uuid" TEXT NOT NULL,
    "callerIdName" TEXT,
    "callerIdNumber" TEXT,
    "callerExtension" TEXT,
    "destinationNumber" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "context" TEXT,
    "startTime" TIMESTAMP(3) NOT NULL,
    "answerTime" TIMESTAMP(3),
    "endTime" TIMESTAMP(3),
    "duration" INTEGER NOT NULL DEFAULT 0,
    "billsec" INTEGER NOT NULL DEFAULT 0,
    "hangupCause" TEXT,
    "answered" BOOLEAN NOT NULL DEFAULT false,
    "readCodec" TEXT,
    "writeCodec" TEXT,
    "tenantId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CallRecord_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CallRecord_uuid_key" ON "CallRecord"("uuid");

-- CreateIndex
CREATE INDEX "CallRecord_tenantId_idx" ON "CallRecord"("tenantId");

-- CreateIndex
CREATE INDEX "CallRecord_startTime_idx" ON "CallRecord"("startTime");

-- CreateIndex
CREATE INDEX "CallRecord_callerIdNumber_idx" ON "CallRecord"("callerIdNumber");

-- CreateIndex
CREATE INDEX "CallRecord_destinationNumber_idx" ON "CallRecord"("destinationNumber");

-- AddForeignKey
ALTER TABLE "CallRecord" ADD CONSTRAINT "CallRecord_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE SET NULL ON UPDATE CASCADE;
