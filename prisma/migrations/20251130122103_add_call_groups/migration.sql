-- CreateTable
CREATE TABLE "CallGroup" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "extension" TEXT NOT NULL,
    "strategy" TEXT NOT NULL DEFAULT 'simultaneous',
    "callerIdPrefix" TEXT,
    "ringTimeout" INTEGER NOT NULL DEFAULT 30,
    "holdMusicFile" TEXT,
    "ringMusicFile" TEXT,
    "greetingFile" TEXT,
    "greetingText" TEXT,
    "greetingVoiceId" TEXT,
    "queueEnabled" BOOLEAN NOT NULL DEFAULT false,
    "maxQueueSize" INTEGER NOT NULL DEFAULT 10,
    "maxWaitTime" INTEGER NOT NULL DEFAULT 300,
    "queueAnnouncePosition" BOOLEAN NOT NULL DEFAULT true,
    "queueAnnounceWaitTime" BOOLEAN NOT NULL DEFAULT false,
    "queueAnnounceInterval" INTEGER NOT NULL DEFAULT 30,
    "queueAnnouncementFile" TEXT,
    "queueMusicFile" TEXT,
    "exitAction" TEXT NOT NULL DEFAULT 'voicemail',
    "exitDestType" TEXT,
    "exitDestination" TEXT,
    "exitKey" TEXT,
    "noAnswerAction" TEXT NOT NULL DEFAULT 'queue',
    "noAnswerDestType" TEXT,
    "noAnswerDestination" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "tenantId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CallGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CallGroupMember" (
    "id" TEXT NOT NULL,
    "memberType" TEXT NOT NULL DEFAULT 'extension',
    "destination" TEXT NOT NULL,
    "timeout" INTEGER NOT NULL DEFAULT 20,
    "delay" INTEGER NOT NULL DEFAULT 0,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "callGroupId" TEXT NOT NULL,

    CONSTRAINT "CallGroupMember_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CallGroup_tenantId_idx" ON "CallGroup"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "CallGroup_tenantId_extension_key" ON "CallGroup"("tenantId", "extension");

-- CreateIndex
CREATE INDEX "CallGroupMember_callGroupId_idx" ON "CallGroupMember"("callGroupId");

-- CreateIndex
CREATE INDEX "CallGroupMember_priority_idx" ON "CallGroupMember"("priority");

-- AddForeignKey
ALTER TABLE "CallGroup" ADD CONSTRAINT "CallGroup_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CallGroupMember" ADD CONSTRAINT "CallGroupMember_callGroupId_fkey" FOREIGN KEY ("callGroupId") REFERENCES "CallGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;
