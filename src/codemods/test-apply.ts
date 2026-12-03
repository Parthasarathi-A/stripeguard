import * as path from 'path';
import * as fs from 'fs';
import { fileURLToPath } from 'url';

import { applyRulesToFile } from './apply.js';
import { renameSourceToPaymentMethod } from './rules/paymentIntents-source-to-payment-method.js';

/**
 * Standalone test: apply the renameSourceToPaymentMethod rule to our fixture
 * and print a before/after summary. Does not modify the fixture file —
 * writes the result to `sample-after.ts` next to it for inspection.
 *
 * Run with: npx tsx src/codemods/test-apply.ts
 */

// Resolve the fixture path relative to THIS file (works regardless of cwd)
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FIXTURE_BEFORE = path.join(__dirname, 'fixtures', 'sample-before.ts');
const FIXTURE_AFTER = path.join(__dirname, 'fixtures', 'sample-after.ts');

async function main() {
  console.log('');
  console.log('🧪 Codemod test run');
  console.log('='.repeat(60));
  console.log(`Fixture:  ${path.basename(FIXTURE_BEFORE)}`);
  console.log(`Rule:     ${renameSourceToPaymentMethod.id}`);
  console.log('');

  // First, copy the fixture to a working file so we never modify the original.
  // The applier will then transform the copy in place.
  const originalText = fs.readFileSync(FIXTURE_BEFORE, 'utf-8');
  fs.writeFileSync(FIXTURE_AFTER, originalText, 'utf-8');

  // Apply the rule
  const result = await applyRulesToFile({
    filePath: FIXTURE_AFTER,
    rules: [renameSourceToPaymentMethod],
    dryRun: false, // write to disk so you can open sample-after.ts to inspect
  });

  // Report
  console.log('📊 Results');
  console.log('='.repeat(60));
  console.log(`Changed:       ${result.changed}`);
  console.log(`Rewrites made: ${result.applications.length}`);
  console.log('');

  if (result.applications.length === 0) {
    console.log('(no rewrites — rule did not match anything)');
  } else {
    console.log('Per-rewrite details:');
    console.log('');
    for (const app of result.applications) {
      console.log(`  📍 line ${app.line}`);
      console.log(`     rule:   ${app.ruleId}`);
      console.log(`     before: ${app.before}`);
      console.log(`     after:  ${app.after}`);
      console.log('');
    }
  }

  console.log('='.repeat(60));
  console.log(`Output written to: ${path.basename(FIXTURE_AFTER)}`);
  console.log('Open it side-by-side with sample-before.ts to compare.');
  console.log('');
}

main().catch((err) => {
  console.error('❌ Test run failed:', err);
  process.exit(1);
});