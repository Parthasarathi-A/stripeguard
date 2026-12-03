import * as path from 'path';
import * as fs from 'fs';
import { fileURLToPath } from 'url';

import { applyRulesToFile } from './apply.js';
import { allRules } from './registry.js';

/**
 * Standalone test: apply ALL registered rules to our fixture
 * and print a before/after summary. Does not modify the fixture file —
 * writes the result to `sample-after.ts` next to it for inspection.
 *
 * Run with: npx tsx src/codemods/test-apply.ts
 */

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FIXTURE_BEFORE = path.join(__dirname, 'fixtures', 'sample-before.ts');
const FIXTURE_AFTER = path.join(__dirname, 'fixtures', 'sample-after.ts');

async function main() {
  console.log('');
  console.log('🧪 Codemod test run');
  console.log('='.repeat(60));
  console.log(`Fixture: ${path.basename(FIXTURE_BEFORE)}`);
  console.log(`Rules registered: ${allRules.length}`);
  for (const rule of allRules) {
    console.log(`   - ${rule.id}`);
  }
  console.log('');

  // Copy fixture → working file so we never modify the original
  const originalText = fs.readFileSync(FIXTURE_BEFORE, 'utf-8');
  fs.writeFileSync(FIXTURE_AFTER, originalText, 'utf-8');

  // Apply ALL registered rules
  const result = await applyRulesToFile({
    filePath: FIXTURE_AFTER,
    rules: allRules,
    dryRun: false,
  });

  // Report
  console.log('📊 Results');
  console.log('='.repeat(60));
  console.log(`Changed:       ${result.changed}`);
  console.log(`Rewrites made: ${result.applications.length}`);
  console.log('');

  if (result.applications.length === 0) {
    console.log('(no rewrites — no rule matched anything)');
  } else {
    // Group by rule id for a cleaner summary
    const byRule = new Map<string, number>();
    for (const app of result.applications) {
      byRule.set(app.ruleId, (byRule.get(app.ruleId) ?? 0) + 1);
    }

    console.log('Per-rule summary:');
    for (const [ruleId, count] of byRule) {
      console.log(`   ${count}x  ${ruleId}`);
    }
    console.log('');

    console.log('Per-rewrite details:');
    console.log('');
    for (const app of result.applications) {
      console.log(`  📍 line ${app.line}  [${app.ruleId}]`);
      console.log(`     before: ${app.before}`);
      console.log(`     after:  ${app.after}`);
      console.log('');
    }
  }

  console.log('='.repeat(60));
  console.log(`Output written to: ${path.basename(FIXTURE_AFTER)}`);
  console.log('');
}

main().catch((err) => {
  console.error('❌ Test run failed:', err);
  process.exit(1);
});