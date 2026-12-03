import { simpleGit } from 'simple-git';

/**
 * Git identity used for StripeGuard commits.
 * The @users.noreply.github.com format is GitHub's recommended bot email format.
 */
const BOT_USER_NAME = 'StripeGuard Bot';
const BOT_USER_EMAIL = 'stripeguard@users.noreply.github.com';

/**
 * Create and checkout a new local branch in the repo at `clonePath`.
 * Fails if the branch already exists.
 */
export async function createMigrationBranch(clonePath: string, branchName: string): Promise<void> {
  const git = simpleGit(clonePath);
  await git.checkoutLocalBranch(branchName);
}

/**
 * Stage all changes and commit with the given message.
 * Returns the commit SHA, or null if there were no changes to commit.
 */
export async function commitChanges(clonePath: string, message: string): Promise<string | null> {
  const git = simpleGit(clonePath);

  // Set the bot's identity for this commit (local to this repo, doesn't touch user config)
  await git.addConfig('user.name', BOT_USER_NAME);
  await git.addConfig('user.email', BOT_USER_EMAIL);

  // Bail if nothing to commit
  const status = await git.status();
  if (status.files.length === 0) {
    return null;
  }

  await git.add('.');
  const result = await git.commit(message);
  return result.commit;
}

/**
 * Push the given branch to origin.
 * The clone URL already carries the installation token (set during clone),
 * so no extra auth is needed here.
 */
export async function pushBranch(clonePath: string, branchName: string): Promise<void> {
  const git = simpleGit(clonePath);
  await git.push('origin', branchName);
}

/**
 * Generate a unique, descriptive branch name for a migration.
 * Format: stripeguard/stripe-migration-YYYY-MM-DD-HHMMSS
 */
export function generateBranchName(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return `stripeguard/stripe-migration-${stamp}`;
}

/**
 * Build a descriptive commit message from the rules that fired.
 */
export function buildCommitMessage(rulesApplied: string[], totalRewrites: number): string {
  const header = `chore(stripe): migrate deprecated SDK usage`;
  const body = [
    '',
    `Automated migration by StripeGuard.`,
    '',
    `Total rewrites: ${totalRewrites}`,
    `Rules applied:`,
    ...rulesApplied.map((r) => `  - ${r}`),
    '',
    `Review each change carefully before merging.`,
  ].join('\n');
  return `${header}\n${body}`;
}