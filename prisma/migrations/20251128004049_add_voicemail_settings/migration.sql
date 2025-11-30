-- AlterTable
ALTER TABLE "Extension" ADD COLUMN     "voicemailAttach" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "voicemailDelete" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "voicemailEmail" TEXT,
ADD COLUMN     "voicemailEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "voicemailGreeting" TEXT,
ADD COLUMN     "voicemailPin" TEXT;
