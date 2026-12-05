-- AlterTable
ALTER TABLE "BusinessSubscription" ADD COLUMN     "endingNoticeFor" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "locale" TEXT NOT NULL DEFAULT 'es';
