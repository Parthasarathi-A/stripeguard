import { CallExpression, NewExpression, SyntaxKind } from 'ts-morph';
import type { CodemodRule } from '../types.js';

/** Default Stripe API version this rule pins clients to. Change it here only. */
export const DEFAULT_TARGET_API_VERSION = '2025-08-27.basil';

/**
 * Rule: Bump `apiVersion` in `new Stripe(key, { apiVersion: '...' })`.
 *
 * The API version is pinned where the client is constructed, so upgrading
 * means rewriting that string literal. Only string literals are touched —
 * a version read from a variable or env var is left to the developer.
 *
 * Example rewrite:
 *   BEFORE: new Stripe(key, { apiVersion: '2024-06-20' })
 *   AFTER:  new Stripe(key, { apiVersion: '2025-08-27.basil' })
 *
 * The target is configurable: `withTargetVersion('2025-xx-xx.name')` builds
 * a rule for any version; `updateApiVersion` (registered by default) uses
 * DEFAULT_TARGET_API_VERSION.
 *
 * This is a `kind: 'new'` rule — the engine hands it NewExpression nodes.
 */
export function withTargetVersion(targetVersion: string): CodemodRule {
  /** The `apiVersion: '<string>'` initializer, if this is `new Stripe(_, { apiVersion: '...' })`. */
  function findApiVersionLiteral(node: CallExpression | NewExpression) {
    if (!node.isKind(SyntaxKind.NewExpression)) return undefined;

    // Constructor must be the bare identifier `Stripe`
    const ctor = node.getExpression();
    if (!ctor.isKind(SyntaxKind.Identifier) || ctor.getText() !== 'Stripe') return undefined;

    // Second argument must be an object literal with `apiVersion: '<string literal>'`
    const config = node.getArguments()[1];
    if (!config?.isKind(SyntaxKind.ObjectLiteralExpression)) return undefined;

    const prop = config.getProperty('apiVersion');
    if (!prop?.isKind(SyntaxKind.PropertyAssignment)) return undefined;

    const initializer = prop.getInitializer();
    if (!initializer?.isKind(SyntaxKind.StringLiteral)) return undefined;

    return initializer;
  }

  return {
    id: 'update-api-version',
    description: `Updates apiVersion in new Stripe(...) to '${targetVersion}'`,
    fromVersion: targetVersion,
    kind: 'new',

    matches(call: CallExpression | NewExpression): boolean {
      const literal = findApiVersionLiteral(call);
      // Already on the target → no-op (keeps the rule idempotent)
      return literal !== undefined && literal.getLiteralValue() !== targetVersion;
    },

    apply(call: CallExpression | NewExpression): void {
      // setLiteralValue keeps the original quote style
      findApiVersionLiteral(call)?.setLiteralValue(targetVersion);
    },
  };
}

export const updateApiVersion: CodemodRule = withTargetVersion(DEFAULT_TARGET_API_VERSION);
