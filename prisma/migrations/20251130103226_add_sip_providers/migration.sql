-- CreateTable
CREATE TABLE "SipProvider" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "registerEnabled" BOOLEAN NOT NULL DEFAULT true,
    "proxy" TEXT NOT NULL,
    "port" INTEGER NOT NULL DEFAULT 5060,
    "transport" TEXT NOT NULL DEFAULT 'udp',
    "username" TEXT,
    "password" TEXT,
    "realm" TEXT,
    "fromUser" TEXT,
    "fromDomain" TEXT,
    "expireSeconds" INTEGER NOT NULL DEFAULT 3600,
    "retrySeconds" INTEGER NOT NULL DEFAULT 30,
    "pingSeconds" INTEGER,
    "callerIdInFrom" BOOLEAN NOT NULL DEFAULT false,
    "cidType" TEXT NOT NULL DEFAULT 'rpid',
    "context" TEXT NOT NULL DEFAULT 'public',
    "channels" INTEGER NOT NULL DEFAULT 0,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SipProvider_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SipProvider_name_key" ON "SipProvider"("name");

-- CreateIndex
CREATE INDEX "SipProvider_enabled_idx" ON "SipProvider"("enabled");
