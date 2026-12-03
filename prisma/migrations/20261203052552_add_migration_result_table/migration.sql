-- CreateTable
CREATE TABLE "MigrationResult" (
    "id" SERIAL NOT NULL,
    "installationId" INTEGER NOT NULL,
    "repoName" TEXT NOT NULL,
    "totalRewrites" INTEGER NOT NULL DEFAULT 0,
    "rulesApplied" TEXT[],
    "rewrites" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'success',
    "errorMessage" TEXT,
    "migratedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MigrationResult_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MigrationResult_installationId_idx" ON "MigrationResult"("installationId");

-- CreateIndex
CREATE INDEX "MigrationResult_repoName_idx" ON "MigrationResult"("repoName");

-- CreateIndex
CREATE INDEX "MigrationResult_migratedAt_idx" ON "MigrationResult"("migratedAt");

-- AddForeignKey
ALTER TABLE "MigrationResult" ADD CONSTRAINT "MigrationResult_installationId_fkey" FOREIGN KEY ("installationId") REFERENCES "Installation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
