-- AlterTable
ALTER TABLE "BusinessSubscription" ADD COLUMN     "cardBrand" TEXT,
ADD COLUMN     "cardLastFour" TEXT,
ADD COLUMN     "manualOnly" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "providerStatus" TEXT;

-- AlterTable
ALTER TABLE "BusinessPayment" ADD COLUMN     "providerPaymentId" TEXT,
ALTER COLUMN "recordedById" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "BusinessPayment_providerPaymentId_key" ON "BusinessPayment"("providerPaymentId");

-- DropForeignKey
ALTER TABLE "BusinessPayment" DROP CONSTRAINT "BusinessPayment_recordedById_fkey";

-- AddForeignKey
ALTER TABLE "BusinessPayment" ADD CONSTRAINT "BusinessPayment_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
