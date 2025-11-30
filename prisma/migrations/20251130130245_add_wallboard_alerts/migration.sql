-- CreateTable
CREATE TABLE "WallboardAlert" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "metric" TEXT NOT NULL,
    "operator" TEXT NOT NULL,
    "threshold" DOUBLE PRECISION NOT NULL,
    "severity" TEXT NOT NULL DEFAULT 'warning',
    "soundEnabled" BOOLEAN NOT NULL DEFAULT true,
    "soundFile" TEXT,
    "callGroupId" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "tenantId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WallboardAlert_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "WallboardAlert_tenantId_idx" ON "WallboardAlert"("tenantId");

-- CreateIndex
CREATE INDEX "WallboardAlert_enabled_idx" ON "WallboardAlert"("enabled");

-- AddForeignKey
ALTER TABLE "WallboardAlert" ADD CONSTRAINT "WallboardAlert_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
