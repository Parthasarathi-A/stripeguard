import { prisma } from '../db.js';

const NPM_LATEST_URL = 'https://registry.npmjs.org/stripe/latest';

/**
 * Fetches the latest published version of the `stripe` npm package.
 * Hits https://registry.npmjs.org/stripe/latest and returns the version string.
 */
export async function fetchLatestStripeVersion(): Promise<string> {
  const response = await fetch(NPM_LATEST_URL);

  if (!response.ok) {
    throw new Error(`npm registry returned ${response.status} ${response.statusText}`);
  }

  const data = (await response.json()) as { version?: string };
  const version = data.version;

  if (!version || typeof version !== 'string') {
    throw new Error('npm registry response did not contain a version field');
  }

  return version;
}

/**
 * Checks npm for the latest `stripe` version. If it's a version we haven't
 * seen before, inserts a new StripeRelease row and returns `isNew: true`.
 * Otherwise returns `isNew: false`.
 *
 * Idempotent — calling multiple times for the same latest version is a no-op.
 */
export async function checkForNewStripeRelease(): Promise<{
  isNew: boolean;
  version: string;
  releaseId?: number;
  seenAt?: Date;
}> {
  console.log('');
  console.log('🔍 Checking npm for new Stripe release...');

  const version = await fetchLatestStripeVersion();
  console.log(`   npm says latest version is: ${version}`);

  const existing = await prisma.stripeRelease.findUnique({
    where: { version },
  });

  if (existing) {
    console.log(`   ⚪ Already seen this version (release id=${existing.id}, first seen ${existing.seenAt.toISOString()})`);
    return { isNew: false, version };
  }

  const release = await prisma.stripeRelease.create({
    data: { version },
  });
  console.log(`   ✅ New release recorded: id=${release.id} version=${version}`);

  return {
    isNew: true,
    version,
    releaseId: release.id,
    seenAt: release.seenAt,
  };
}