import { prisma } from '../db.js';
import { migrateInstallation } from '../codemods/migrate-installation.js';

/**
 * Fan-out orchestrator: given a StripeRelease id, triggers a migration for
 * every active installation, threading the releaseId through so each
 * MigrationResult row traces back to the release that caused it.
 *
 * Per-installation errors are isolated — one failure doesn't stop the others.
 *
 * Marks the StripeRelease's processedAt timestamp when done (even if some
 * installations failed — the release has been "processed," outcomes vary).
 */
export async function runReleaseResponse(releaseId: number): Promise<{
  releaseId: number;
  version: string;
  totalInstallations: number;
  successCount: number;
  failedCount: number;
  perInstallation: Array<{
    installationId: number;
    accountName: string;
    status: 'completed' | 'threw';
    repoOutcomes?: unknown;
    error?: string;
  }>;
}> {
  console.log('');
  console.log(`📢 Running release response for releaseId=${releaseId}`);

  const release = await prisma.stripeRelease.findUnique({
    where: { id: releaseId },
  });
  if (!release) throw new Error(`StripeRelease with id=${releaseId} not found`);

  console.log(`   Version: ${release.version}`);

  // Fetch all active installations — these are who we'll migrate
  const installations = await prisma.installation.findMany({
    where: { status: 'active' },
  });
  console.log(`   Active installations: ${installations.length}`);

  if (installations.length === 0) {
    // Still mark the release as processed — there was just nothing to do
    await prisma.stripeRelease.update({
      where: { id: releaseId },
      data: { processedAt: new Date() },
    });
    return {
      releaseId,
      version: release.version,
      totalInstallations: 0,
      successCount: 0,
      failedCount: 0,
      perInstallation: [],
    };
  }

  const perInstallation: Array<{
    installationId: number;
    accountName: string;
    status: 'completed' | 'threw';
    repoOutcomes?: unknown;
    error?: string;
  }> = [];
  let successCount = 0;
  let failedCount = 0;

  for (const inst of installations) {
    console.log('');
    console.log(`   ⏩ Fan-out → installation id=${inst.id} (${inst.accountName})`);
    try {
      const outcome = await migrateInstallation(inst.id, releaseId);
      perInstallation.push({
        installationId: inst.id,
        accountName: inst.accountName,
        status: 'completed',
        repoOutcomes: outcome.results,
      });
      successCount++;
    } catch (err: any) {
      const msg = err?.message || String(err);
      console.error(`   ❌ Installation ${inst.id} threw: ${msg}`);
      perInstallation.push({
        installationId: inst.id,
        accountName: inst.accountName,
        status: 'threw',
        error: msg,
      });
      failedCount++;
    }
  }

  // Mark the release as processed regardless of per-install outcomes
  await prisma.stripeRelease.update({
    where: { id: releaseId },
    data: { processedAt: new Date() },
  });

  console.log('');
  console.log(`🏁 Release response complete: ${successCount} succeeded, ${failedCount} threw`);
  return {
    releaseId,
    version: release.version,
    totalInstallations: installations.length,
    successCount,
    failedCount,
    perInstallation,
  };
}