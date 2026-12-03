-- CreateTable
CREATE TABLE "StripeRelease" (
    "id" SERIAL NOT NULL,
    "version" TEXT NOT NULL,
    "seenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),

    CONSTRAINT "StripeRelease_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StripeRelease_version_key" ON "StripeRelease"("version");

-- CreateIndex
CREATE INDEX "StripeRelease_seenAt_idx" ON "StripeRelease"("seenAt");
