import { prisma } from '../db.js';
import { getInstallationToken } from '../github-auth.js';
import { cloneRepo } from '../scanner/clone.js';
import { scanRepoForStripe } from '../scanner/scanner.js';
import { applyRulesToFile } from './apply.js';
import { allRules } from './registry.js';
import {
  createMigrationBranch,
  commitChanges,
  pushBranch,
  generateBranchName,
  buildCommitMessage,
} from './git-ops.js';
import type { RuleApplication } from './types.js';
import * as path from 'path';

/**
 * Orchestrates a full migration for one installation.
 *
 * For each repo:
 *   1. Clone it (with auth token)
 *   2. Scan to find files that use Stripe
 *   3. Apply all registered rules to each Stripe-using file
 *   4. If any rewrites happened:
 *        - Create a new branch
 *        - Commit the changes
 *        - Push the branch to GitHub
 *   5. Save a MigrationResult row recording the outcome
 *   6. Clean up the temp folder
 */
export async function migrateInstallation(installationId: number): Promise<{
  installationId: number;
  totalRepos: number;
  successCount: number;
  failedCount: number;
  results: Array<{
    repo: string;
    status: string; // "success" | "no_changes" | "push_failed" | "failed"
    totalRewrites?: number;
    rulesApplied?: string[];
    branchName?: string;
    commitSha?: string;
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
    status: string;
    totalRewrites?: number;
    rulesApplied?: string[];
    branchName?: string;
    commitSha?: string;
    error?: string;
  }> = [];
  let successCount = 0;
  let failedCount = 0;

  for (const repoName of installation.repos) {
    const repoUrl = `https://github.com/${installation.accountName}/${repoName}.git`;
    let clone: Awaited<ReturnType<typeof cloneRepo>> | null = null;

    try {
      // Step 1: clone
      clone = await cloneRepo(repoUrl, token);

      // Step 2: scan to narrow down which files to run rules against
      const scanResult = await scanRepoForStripe(clone.path);
      const stripeFiles = Array.from(new Set(scanResult.calls.map((c) => c.file)));
      console.log(`   📝 ${repoName}: ${stripeFiles.length} file(s) use Stripe`);

      // Step 3: apply all rules to each Stripe file; collect per-rewrite records
      const allRewrites: RuleApplication[] = [];
      for (const relFile of stripeFiles) {
        const absFile = path.join(clone.path, relFile);
        const r = await applyRulesToFile({
          filePath: absFile,
          rules: allRules,
          dryRun: false,
        });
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

      // Step 4: git branch + commit + push (only if rewrites happened)
      let branchName: string | null = null;
      let commitSha: string | null = null;
      let status: string = 'success';
      let errorMessage: string | null = null;

      if (allRewrites.length === 0) {
        status = 'no_changes';
        console.log(`   ⚪ ${repoName}: 0 rewrites, skipping branch/commit/push`);
      } else {
        branchName = generateBranchName();
        const commitMessage = buildCommitMessage(rulesApplied, allRewrites.length);

        try {
          await createMigrationBranch(clone.path, branchName);
          console.log(`   🌿 ${repoName}: created branch ${branchName}`);

          const sha = await commitChanges(clone.path, commitMessage);
          commitSha = sha;
          console.log(`   ✍️  ${repoName}: committed ${sha?.substring(0, 7)}`);

          await pushBranch(clone.path, branchName);
          console.log(`   🚀 ${repoName}: pushed branch to GitHub`);
        } catch (gitErr: any) {
          // Partial failure: commit may have succeeded but push failed, etc.
          status = 'push_failed';
          errorMessage = gitErr?.message || String(gitErr);
          console.error(`   ⚠️  ${repoName}: git operation failed — ${errorMessage}`);
        }
      }

      // Step 5: save MigrationResult row
      await prisma.migrationResult.create({
        data: {
          installationId: installation.id,
          repoName,
          totalRewrites: allRewrites.length,
          rulesApplied,
          rewrites: allRewrites as any,
          branchName,
          commitSha,
          status,
          errorMessage,
        },
      });

      console.log(`   ✅ ${repoName}: status=${status}, ${allRewrites.length} rewrite(s), ${rulesApplied.length} rule(s)`);
      results.push({
        repo: repoName,
        status,
        totalRewrites: allRewrites.length,
        rulesApplied,
        branchName: branchName ?? undefined,
        commitSha: commitSha ?? undefined,
      });
      successCount++;
    } catch (err: any) {
      // Hard failure: clone failed, scan threw, DB insert failed, etc.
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