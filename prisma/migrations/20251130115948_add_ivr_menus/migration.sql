-- CreateTable
CREATE TABLE "IvrMenu" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "extension" TEXT NOT NULL,
    "directDialEnabled" BOOLEAN NOT NULL DEFAULT false,
    "greetingType" TEXT NOT NULL DEFAULT 'tts',
    "greetingText" TEXT,
    "greetingFile" TEXT,
    "greetingVoiceId" TEXT,
    "timeout" INTEGER NOT NULL DEFAULT 10,
    "timeoutRetries" INTEGER NOT NULL DEFAULT 3,
    "timeoutAction" TEXT NOT NULL DEFAULT 'replay',
    "timeoutDestType" TEXT,
    "timeoutDestination" TEXT,
    "invalidRetries" INTEGER NOT NULL DEFAULT 3,
    "invalidAction" TEXT NOT NULL DEFAULT 'replay',
    "invalidDestType" TEXT,
    "invalidDestination" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "tenantId" TEXT NOT NULL,
    "parentIvrId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IvrMenu_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IvrOption" (
    "id" TEXT NOT NULL,
    "digit" TEXT NOT NULL,
    "label" TEXT,
    "destType" TEXT NOT NULL,
    "destination" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "ivrMenuId" TEXT NOT NULL,

    CONSTRAINT "IvrOption_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "IvrMenu_tenantId_idx" ON "IvrMenu"("tenantId");

-- CreateIndex
CREATE INDEX "IvrMenu_parentIvrId_idx" ON "IvrMenu"("parentIvrId");

-- CreateIndex
CREATE UNIQUE INDEX "IvrMenu_tenantId_extension_key" ON "IvrMenu"("tenantId", "extension");

-- CreateIndex
CREATE INDEX "IvrOption_ivrMenuId_idx" ON "IvrOption"("ivrMenuId");

-- CreateIndex
CREATE UNIQUE INDEX "IvrOption_ivrMenuId_digit_key" ON "IvrOption"("ivrMenuId", "digit");

-- AddForeignKey
ALTER TABLE "IvrMenu" ADD CONSTRAINT "IvrMenu_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IvrMenu" ADD CONSTRAINT "IvrMenu_parentIvrId_fkey" FOREIGN KEY ("parentIvrId") REFERENCES "IvrMenu"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IvrOption" ADD CONSTRAINT "IvrOption_ivrMenuId_fkey" FOREIGN KEY ("ivrMenuId") REFERENCES "IvrMenu"("id") ON DELETE CASCADE ON UPDATE CASCADE;
