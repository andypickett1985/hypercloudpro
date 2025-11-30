-- AlterTable
ALTER TABLE "PhoneNumber" ADD COLUMN     "timeConditionId" TEXT;

-- CreateTable
CREATE TABLE "TimeCondition" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "matchAction" TEXT NOT NULL DEFAULT 'continue',
    "matchDestination" TEXT,
    "noMatchAction" TEXT NOT NULL DEFAULT 'continue',
    "noMatchDestination" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "tenantId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TimeCondition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TimeConditionPeriod" (
    "id" TEXT NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "timeConditionId" TEXT NOT NULL,

    CONSTRAINT "TimeConditionPeriod_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TimeConditionHoliday" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "recurring" BOOLEAN NOT NULL DEFAULT false,
    "timeConditionId" TEXT NOT NULL,

    CONSTRAINT "TimeConditionHoliday_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TimeCondition_tenantId_idx" ON "TimeCondition"("tenantId");

-- CreateIndex
CREATE INDEX "TimeConditionPeriod_timeConditionId_idx" ON "TimeConditionPeriod"("timeConditionId");

-- CreateIndex
CREATE INDEX "TimeConditionHoliday_timeConditionId_idx" ON "TimeConditionHoliday"("timeConditionId");

-- CreateIndex
CREATE INDEX "TimeConditionHoliday_date_idx" ON "TimeConditionHoliday"("date");

-- CreateIndex
CREATE INDEX "PhoneNumber_timeConditionId_idx" ON "PhoneNumber"("timeConditionId");

-- AddForeignKey
ALTER TABLE "PhoneNumber" ADD CONSTRAINT "PhoneNumber_timeConditionId_fkey" FOREIGN KEY ("timeConditionId") REFERENCES "TimeCondition"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimeCondition" ADD CONSTRAINT "TimeCondition_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimeConditionPeriod" ADD CONSTRAINT "TimeConditionPeriod_timeConditionId_fkey" FOREIGN KEY ("timeConditionId") REFERENCES "TimeCondition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimeConditionHoliday" ADD CONSTRAINT "TimeConditionHoliday_timeConditionId_fkey" FOREIGN KEY ("timeConditionId") REFERENCES "TimeCondition"("id") ON DELETE CASCADE ON UPDATE CASCADE;
