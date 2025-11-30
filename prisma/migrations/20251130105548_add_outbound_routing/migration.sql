-- AlterTable
ALTER TABLE "Tenant" ADD COLUMN     "failoverProviderId" TEXT,
ADD COLUMN     "outboundProviderId" TEXT;

-- CreateTable
CREATE TABLE "OutboundRoute" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "pattern" TEXT NOT NULL,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "providerId" TEXT NOT NULL,
    "failoverProviderId" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "tenantId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OutboundRoute_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OutboundRoute_tenantId_priority_idx" ON "OutboundRoute"("tenantId", "priority");

-- CreateIndex
CREATE INDEX "OutboundRoute_providerId_idx" ON "OutboundRoute"("providerId");

-- CreateIndex
CREATE INDEX "OutboundRoute_failoverProviderId_idx" ON "OutboundRoute"("failoverProviderId");

-- CreateIndex
CREATE INDEX "Tenant_outboundProviderId_idx" ON "Tenant"("outboundProviderId");

-- CreateIndex
CREATE INDEX "Tenant_failoverProviderId_idx" ON "Tenant"("failoverProviderId");

-- AddForeignKey
ALTER TABLE "Tenant" ADD CONSTRAINT "Tenant_outboundProviderId_fkey" FOREIGN KEY ("outboundProviderId") REFERENCES "SipProvider"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tenant" ADD CONSTRAINT "Tenant_failoverProviderId_fkey" FOREIGN KEY ("failoverProviderId") REFERENCES "SipProvider"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OutboundRoute" ADD CONSTRAINT "OutboundRoute_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "SipProvider"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OutboundRoute" ADD CONSTRAINT "OutboundRoute_failoverProviderId_fkey" FOREIGN KEY ("failoverProviderId") REFERENCES "SipProvider"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OutboundRoute" ADD CONSTRAINT "OutboundRoute_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
