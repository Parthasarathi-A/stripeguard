-- AlterTable
ALTER TABLE "MigrationResult" ADD COLUMN     "stripeReleaseId" INTEGER;

-- AddForeignKey
ALTER TABLE "MigrationResult" ADD CONSTRAINT "MigrationResult_stripeReleaseId_fkey" FOREIGN KEY ("stripeReleaseId") REFERENCES "StripeRelease"("id") ON DELETE SET NULL ON UPDATE CASCADE;
