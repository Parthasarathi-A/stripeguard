import { prisma } from '../db.js';
import { getInstallationToken } from '../github-auth.js';
import { cloneRepo } from '../scanner/clone.js';
import { scanRepoForStripe } from '../scanner/scanner.js';
import { applyRulesToFile } from './apply.js';
import { allRules } from './registry.js';
import type { RuleApplication } from './types.js';
import * as path from 'path';

/**
 * Orchestrates a full migration for one installation:
 *   1. Load installation from DB (must exist and be active)
 *   2. Get a fresh GitHub token
 *   3. For each repo:
 *      - Clone it
 *      - Scan to find which files use Stripe
 *      - Apply all registered rules to each Stripe-using file
 *      - Collect rewrites, save MigrationResult row
 *      - Clean up the temp folder
 *
 * Unlike the scanner, this actually MODIFIES files in the clone — but since
 * the clone is in a temp folder, those modifications are never pushed anywhere.
 * (PR creation is Week 3; today we just prove the migration logic works.)
 */
export async function migrateInstallation(installationId: number): Promise<{
  installationId: number;
  totalRepos: number;
  successCount: number;
  failedCount: number;
  results: Array<{
    repo: string;
    status: 'success' | 'failed';
    totalRewrites?: number;
    rulesApplied?: string[];
    error?: string;
  }>;
}> {
  console.log('');
  console.log(`🚀 Starting migration for installation id=${installationId}`);

  const installation = await prisma.installation.findUnique({
    where: { id: installationId },
  });

  if (!installation) {
    throw new Error(`Installation with id=${installationId} not found`);
  }
  if (installation.status !== 'active') {
    throw new Error(`Installation id=${installationId} is ${installation.status}, not active`);
  }
  if (installation.repos.length === 0) {
    console.log(`   ⚠️  No repos to migrate for this installation`);
    return { installationId, totalRepos: 0, successCount: 0, failedCount: 0, results: [] };
  }

  console.log(`   Account: ${installation.accountName}`);
  console.log(`   Repos: ${installation.repos.join(', ')}`);
  console.log(`   Rules loaded: ${allRules.length}`);

  const token = await getInstallationToken(installation.githubInstallationId);
  console.log(`   ✅ Got installation token`);

  const results: Array<{
    repo: string;
    status: 'success' | 'failed';
    totalRewrites?: number;
    rulesApplied?: string[];
    error?: string;
  }> = [];
  let successCount = 0;
  let failedCount = 0;

  for (const repoName of installation.repos) {
    const repoUrl = `https://github.com/${installation.accountName}/${repoName}.git`;
    let clone: Awaited<ReturnType<typeof cloneRepo>> | null = null;

    try {
      clone = await cloneRepo(repoUrl, token);

      // Step A: scan to find files that use Stripe (avoid parsing every file for no reason)
      const scanResult = await scanRepoForStripe(clone.path);
      const stripeFiles = Array.from(new Set(scanResult.calls.map((c) => c.file)));

      console.log(`   📝 ${repoName}: ${stripeFiles.length} file(s) use Stripe`);

      // Step B: apply all rules to each Stripe-using file
      const allRewrites: RuleApplication[] = [];
      for (const relFile of stripeFiles) {
        const absFile = path.join(clone.path, relFile);
        const r = await applyRulesToFile({
          filePath: absFile,
          rules: allRules,
          dryRun: false, // modifies the clone — safe, it's a temp folder
        });
        // Normalise file paths to repo-relative for storage
        for (const app of r.applications) {
          allRewrites.push({
            ruleId: app.ruleId,
            file: relFile,
            line: app.line,
            before: app.before,
            after: app.after,
          });
        }
      }

      const rulesApplied = Array.from(new Set(allRewrites.map((r) => r.ruleId)));

      // Step C: save MigrationResult row
      await prisma.migrationResult.create({
        data: {
          installationId: installation.id,
          repoName,
          totalRewrites: allRewrites.length,
          rulesApplied,
          rewrites: allRewrites as any,
          status: 'success',
        },
      });

      console.log(`   ✅ ${repoName}: ${allRewrites.length} rewrite(s), ${rulesApplied.length} rule(s) applied`);
      results.push({
        repo: repoName,
        status: 'success',
        totalRewrites: allRewrites.length,
        rulesApplied,
      });
      successCount++;
    } catch (err: any) {
      const msg = err?.message || String(err);
      console.error(`   ❌ ${repoName}: ${msg}`);

      try {
        await prisma.migrationResult.create({
          data: {
            installationId: installation.id,
            repoName,
            totalRewrites: 0,
            rulesApplied: [],
            rewrites: [] as any,
            status: 'failed',
            errorMessage: msg.substring(0, 500),
          },
        });
      } catch (dbErr) {
        console.error(`   ❌ Also failed to save error record:`, dbErr);
      }

      results.push({ repo: repoName, status: 'failed', error: msg });
      failedCount++;
    } finally {
      if (clone) await clone.cleanup();
    }
  }

  console.log('');
  console.log(`🏁 Migration complete: ${successCount} succeeded, ${failedCount} failed`);
  return { installationId, totalRepos: installation.repos.length, successCount, failedCount, results };
}