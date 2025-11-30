-- AlterTable
ALTER TABLE "Extension" ADD COLUMN     "dndEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "forwardBusyEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "forwardBusyNumber" TEXT,
ADD COLUMN     "forwardCallerIdMode" TEXT NOT NULL DEFAULT 'original',
ADD COLUMN     "forwardNoAnswerEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "forwardNoAnswerNumber" TEXT,
ADD COLUMN     "forwardNoAnswerTimeout" INTEGER NOT NULL DEFAULT 30,
ADD COLUMN     "forwardNotRegisteredEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "forwardNotRegisteredNumber" TEXT;
