-- AlterTable
ALTER TABLE "Extension" ADD COLUMN     "recordingEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "recordingMaskingAllowed" BOOLEAN NOT NULL DEFAULT false;
