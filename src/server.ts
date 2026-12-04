import Fastify from 'fastify';
import 'dotenv/config';
import { readFileSync } from 'fs';
import { Webhooks } from '@octokit/webhooks';
import { prisma } from './db.js';
import { registerInstallationHandlers } from './handlers/installation.js';
import { registerRepositoryHandlers } from './handlers/repositories.js';
import { scanInstallation } from './scanner/scan-installation.js';
import { migrateInstallation } from './codemods/migrate-installation.js';
import { checkForNewStripeRelease } from './stripe-releases/npm-poll.js';
import { runReleaseResponse } from './stripe-releases/release-response.js';
import cors from '@fastify/cors';

const fastify = Fastify({
  logger: { level: 'warn' },
});

// Clean one-line request summaries (replaces Fastify's noisy per-request JSON)
fastify.addHook('onResponse', async (request, reply) => {
  const method = request.method;
  const url = request.url;
  const status = reply.statusCode;
  const responseTime = Math.round(reply.elapsedTime);

  const eventName = request.headers['x-github-event'];
  const eventAction = (request.body as any)?.action;
  const eventContext = eventName
    ? ` (${eventName}${eventAction ? `:${eventAction}` : ''})`
    : '';

  const emoji = status >= 500 ? '🔥' : status >= 400 ? '⚠️' : '→';

  console.log(`${emoji} ${method} ${url}${eventContext} ${status} ${responseTime}ms`);
});

// Load GitHub App credentials from .env
const GITHUB_APP_ID = process.env.GITHUB_APP_ID;
const GITHUB_APP_PRIVATE_KEY_PATH = process.env.GITHUB_APP_PRIVATE_KEY_PATH;
const GITHUB_WEBHOOK_SECRET = process.env.GITHUB_WEBHOOK_SECRET;

if (!GITHUB_APP_ID || !GITHUB_APP_PRIVATE_KEY_PATH || !GITHUB_WEBHOOK_SECRET) {
  console.error('❌ Missing GitHub App credentials in .env');
  process.exit(1);
}

let privateKey: string;
try {
  privateKey = readFileSync(GITHUB_APP_PRIVATE_KEY_PATH, 'utf-8');
} catch (err) {
  console.error(`❌ Could not read private key at ${GITHUB_APP_PRIVATE_KEY_PATH}`);
  process.exit(1);
}

console.log('✅ GitHub App credentials loaded');
console.log(`   App ID: ${GITHUB_APP_ID}`);
console.log(`   Private key length: ${privateKey.length} chars`);
console.log(`   Webhook secret length: ${GITHUB_WEBHOOK_SECRET.length} chars`);

// Initialize the webhooks handler with our secret
const webhooks = new Webhooks({
  secret: GITHUB_WEBHOOK_SECRET,
});

// Register all webhook event handlers
registerInstallationHandlers(webhooks);
registerRepositoryHandlers(webhooks);

// Catch-all: log unhandled events for visibility
webhooks.onAny(({ id, name, payload }) => {
  try {
    if (
      name === 'installation' &&
      ['created', 'deleted', 'suspend', 'unsuspend'].includes((payload as any).action)
    ) {
      return;
    }
    if (
      name === 'installation_repositories' &&
      ['added', 'removed'].includes((payload as any).action)
    ) {
      return;
    }
    console.log('');
    console.log(`📩 Webhook received: ${name} / ${(payload as any).action || 'N/A'}`);
    console.log(`   Event ID: ${id}`);
    console.log(`   Sender: ${(payload as any).sender?.login || 'unknown'}`);
  } catch (err) {
    console.error('   ❌ Catch-all handler error:', err);
  }
});

// Health check endpoint
fastify.get('/health', async () => {
  return { status: 'ok', timestamp: new Date().toISOString() };
});

// Admin endpoint: list all installations
fastify.get('/installations', async (request, reply) => {
  const statusFilter = (request.query as any)?.status;
  const where = statusFilter ? { status: statusFilter } : {};

  try {
    const installations = await prisma.installation.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });

    const serialized = installations.map(inst => ({
      ...inst,
      githubInstallationId: inst.githubInstallationId.toString(),
    }));

    return {
      count: serialized.length,
      installations: serialized,
    };
  } catch (err) {
    console.error('❌ Failed to list installations:', err);
    reply.code(500).send({ error: 'Failed to fetch installations' });
  }
});

// Trigger a scan for one installation's repos
fastify.post<{ Params: { installationId: string } }>('/scan/:installationId', async (request, reply) => {
  const idParam = parseInt(request.params.installationId, 10);

  if (isNaN(idParam) || idParam < 1) {
    reply.code(400).send({ error: 'Invalid installationId — must be a positive integer' });
    return;
  }

  try {
    const summary = await scanInstallation(idParam);
    return summary;
  } catch (err: any) {
    const msg = err?.message || 'Unknown error';
    console.error(`❌ Scan failed for installationId=${idParam}:`, msg);
    reply.code(500).send({ error: msg });
  }
});

// List historical scan results for one installation (newest first)
fastify.get<{ Params: { installationId: string } }>('/scans/:installationId', async (request, reply) => {
  const idParam = parseInt(request.params.installationId, 10);

  if (isNaN(idParam) || idParam < 1) {
    reply.code(400).send({ error: 'Invalid installationId' });
    return;
  }

  try {
    const scans = await prisma.scanResult.findMany({
      where: { installationId: idParam },
      orderBy: { scannedAt: 'desc' },
      take: 50,
    });

    return {
      count: scans.length,
      scans,
    };
  } catch (err) {
    console.error('❌ Failed to list scans:', err);
    reply.code(500).send({ error: 'Failed to fetch scans' });
  }
});

// Trigger a full migration run for one installation
fastify.post<{ Params: { installationId: string } }>('/migrate/:installationId', async (request, reply) => {
  const idParam = parseInt(request.params.installationId, 10);

  if (isNaN(idParam) || idParam < 1) {
    reply.code(400).send({ error: 'Invalid installationId — must be a positive integer' });
    return;
  }

  try {
    const summary = await migrateInstallation(idParam);
    return summary;
  } catch (err: any) {
    const msg = err?.message || 'Unknown error';
    console.error(`❌ Migration failed for installationId=${idParam}:`, msg);
    reply.code(500).send({ error: msg });
  }
});

// List historical migration results for one installation (newest first)
fastify.get<{ Params: { installationId: string } }>('/migrations/:installationId', async (request, reply) => {
  const idParam = parseInt(request.params.installationId, 10);

  if (isNaN(idParam) || idParam < 1) {
    reply.code(400).send({ error: 'Invalid installationId' });
    return;
  }

  try {
    const migrations = await prisma.migrationResult.findMany({
      where: { installationId: idParam },
      orderBy: { migratedAt: 'desc' },
      take: 50,
    });

    return {
      count: migrations.length,
      migrations,
    };
  } catch (err) {
    console.error('❌ Failed to list migrations:', err);
    reply.code(500).send({ error: 'Failed to fetch migrations' });
  }
});

// Check npm for a new Stripe release; records it if we haven't seen it before.
// If new, auto-fires the fan-out (migrations across all active installations).
fastify.post('/releases/check', async (request, reply) => {
  try {
    const result = await checkForNewStripeRelease();

    if (result.isNew && result.releaseId) {
      try {
        const fanOut = await runReleaseResponse(result.releaseId);
        return { ...result, fanOut };
      } catch (fanErr: any) {
        console.error(`❌ Fan-out failed for new release:`, fanErr);
        return { ...result, fanOutError: fanErr?.message || String(fanErr) };
      }
    }

    return result;
  } catch (err: any) {
    const msg = err?.message || 'Unknown error';
    console.error(`❌ Release check failed:`, msg);
    reply.code(500).send({ error: msg });
  }
});

// List all Stripe releases we've seen (newest first)
fastify.get('/releases', async (request, reply) => {
  try {
    const releases = await prisma.stripeRelease.findMany({
      orderBy: { seenAt: 'desc' },
      take: 50,
    });
    return {
      count: releases.length,
      releases,
    };
  } catch (err) {
    console.error('❌ Failed to list releases:', err);
    reply.code(500).send({ error: 'Failed to fetch releases' });
  }
});

// Manually trigger the fan-out for a known release id
fastify.post<{ Params: { id: string } }>('/releases/:id/process', async (request, reply) => {
  const idParam = parseInt(request.params.id, 10);
  if (isNaN(idParam) || idParam < 1) {
    reply.code(400).send({ error: 'Invalid release id' });
    return;
  }
  try {
    const result = await runReleaseResponse(idParam);
    return result;
  } catch (err: any) {
    const msg = err?.message || 'Unknown error';
    console.error(`❌ Release processing failed:`, msg);
    reply.code(500).send({ error: msg });
  }
});

// List all MigrationResults triggered by a specific release
fastify.get<{ Params: { id: string } }>('/releases/:id/migrations', async (request, reply) => {
  const idParam = parseInt(request.params.id, 10);
  if (isNaN(idParam) || idParam < 1) {
    reply.code(400).send({ error: 'Invalid release id' });
    return;
  }
  try {
    const migrations = await prisma.migrationResult.findMany({
      where: { stripeReleaseId: idParam },
      orderBy: { migratedAt: 'desc' },
    });
    return {
      releaseId: idParam,
      count: migrations.length,
      migrations,
    };
  } catch (err) {
    console.error('❌ Failed to list migrations for release:', err);
    reply.code(500).send({ error: 'Failed to fetch migrations' });
  }
});

// Webhook endpoint — receives events from GitHub
fastify.post('/webhook', async (request, reply) => {
  const signature = request.headers['x-hub-signature-256'] as string;
  const eventName = request.headers['x-github-event'] as string;
  const deliveryId = request.headers['x-github-delivery'] as string;

  if (!signature || !eventName || !deliveryId) {
    console.warn('⚠️  Webhook rejected: missing required headers');
    reply.code(400).send({ error: 'Missing required webhook headers' });
    return;
  }

  const payload = JSON.stringify(request.body);

  try {
    await webhooks.verifyAndReceive({
      id: deliveryId,
      name: eventName as any,
      signature: signature,
      payload: payload,
    });
    reply.code(200).send({ status: 'ok' });
  } catch (err: any) {
    if (err?.name === 'WebhookSignatureVerificationError' || /signature/i.test(err?.message || '')) {
      console.error(`❌ Webhook signature invalid (delivery=${deliveryId})`);
      reply.code(400).send({ error: 'Invalid signature' });
      return;
    }

    console.error(`❌ Webhook handler failed (delivery=${deliveryId}, event=${eventName}):`, err);
    reply.code(200).send({ status: 'ok', warning: 'processed with errors' });
  }
});

// Start the server
const start = async () => {
  try {
    // Register CORS so our Vite frontend can call this API
    await fastify.register(cors, {
      origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
      credentials: true,
    });
    await fastify.register(cors, {
      origin: [
      'http://localhost:5173',         // Vite dev server
      'http://127.0.0.1:5173',         // alternate localhost form
    'https://stripeguard.vercel.app', // production frontend on Vercel
  ],
      credentials: true,
    });

    const port = Number(process.env.PORT) || 3000;
    await fastify.listen({ port, host: '0.0.0.0' });
    console.log(`🚀 StripeGuard server running on http://localhost:${port}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();