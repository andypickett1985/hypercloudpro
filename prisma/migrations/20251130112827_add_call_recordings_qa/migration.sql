-- CreateTable
CREATE TABLE "CallRecording" (
    "id" TEXT NOT NULL,
    "callRecordId" TEXT,
    "filePath" TEXT NOT NULL,
    "duration" INTEGER NOT NULL,
    "fileSize" INTEGER,
    "extensionNumber" TEXT,
    "extensionName" TEXT,
    "callerIdNumber" TEXT,
    "callerIdName" TEXT,
    "destinationNumber" TEXT,
    "direction" TEXT,
    "callTime" TIMESTAMP(3),
    "transcriptionId" TEXT,
    "transcriptionStatus" TEXT NOT NULL DEFAULT 'pending',
    "transcription" JSONB,
    "sentiment" TEXT,
    "sentimentScore" DOUBLE PRECISION,
    "sentimentDetails" JSONB,
    "summary" TEXT,
    "topics" JSONB,
    "complianceResults" JSONB,
    "complianceScore" DOUBLE PRECISION,
    "reviewStatus" TEXT NOT NULL DEFAULT 'unreviewed',
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewNotes" TEXT,
    "starRating" INTEGER,
    "criteriaScores" JSONB,
    "overallScore" DOUBLE PRECISION,
    "tenantId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CallRecording_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QACriterion" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "weight" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "maxScore" INTEGER NOT NULL DEFAULT 5,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "tenantId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "QACriterion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompliancePhrase" (
    "id" TEXT NOT NULL,
    "phrase" TEXT NOT NULL,
    "description" TEXT,
    "required" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "tenantId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CompliancePhrase_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CallRecording_callRecordId_key" ON "CallRecording"("callRecordId");

-- CreateIndex
CREATE INDEX "CallRecording_tenantId_idx" ON "CallRecording"("tenantId");

-- CreateIndex
CREATE INDEX "CallRecording_reviewStatus_idx" ON "CallRecording"("reviewStatus");

-- CreateIndex
CREATE INDEX "CallRecording_transcriptionStatus_idx" ON "CallRecording"("transcriptionStatus");

-- CreateIndex
CREATE INDEX "CallRecording_callTime_idx" ON "CallRecording"("callTime");

-- CreateIndex
CREATE INDEX "CallRecording_extensionNumber_idx" ON "CallRecording"("extensionNumber");

-- CreateIndex
CREATE INDEX "QACriterion_tenantId_idx" ON "QACriterion"("tenantId");

-- CreateIndex
CREATE INDEX "QACriterion_sortOrder_idx" ON "QACriterion"("sortOrder");

-- CreateIndex
CREATE INDEX "CompliancePhrase_tenantId_idx" ON "CompliancePhrase"("tenantId");

-- AddForeignKey
ALTER TABLE "CallRecording" ADD CONSTRAINT "CallRecording_callRecordId_fkey" FOREIGN KEY ("callRecordId") REFERENCES "CallRecord"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CallRecording" ADD CONSTRAINT "CallRecording_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QACriterion" ADD CONSTRAINT "QACriterion_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompliancePhrase" ADD CONSTRAINT "CompliancePhrase_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
