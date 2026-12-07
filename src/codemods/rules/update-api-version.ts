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
 * NO DOWNGRADES: only the YYYY-MM-DD date prefix decides ordering (the
 * codename after it — basil, clover, … — is cosmetic). The rewrite happens
 * ONLY when the target's date is strictly later than the current one; equal
 * or newer versions are left alone. Values without a leading YYYY-MM-DD date
 * are never touched, since their order is unknown.
 *
 * The target is configurable: `withTargetVersion('2025-xx-xx.name')` builds
 * a rule for any version; `updateApiVersion` (registered by default) uses
 * DEFAULT_TARGET_API_VERSION.
 *
 * This is a `kind: 'new'` rule — the engine hands it NewExpression nodes.
 */
/** The YYYY-MM-DD prefix of an API version, or undefined if it doesn't start with one. */
function versionDate(version: string): string | undefined {
  const date = version.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined;
}

/** True only when `target` is strictly newer than `current` by date (YYYY-MM-DD sorts lexically). */
function isUpgrade(current: string, target: string): boolean {
  const currentDate = versionDate(current);
  const targetDate = versionDate(target);
  if (!currentDate || !targetDate) return false;
  return targetDate > currentDate;
}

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
      // Rewrite only on a strict upgrade by date. Equal or newer → no-op, which
      // also keeps the rule idempotent and makes downgrades impossible.
      return literal !== undefined && isUpgrade(literal.getLiteralValue(), targetVersion);
    },

    apply(call: CallExpression | NewExpression): void {
      // setLiteralValue keeps the original quote style
      findApiVersionLiteral(call)?.setLiteralValue(targetVersion);
    },
  };
}

export const updateApiVersion: CodemodRule = withTargetVersion(DEFAULT_TARGET_API_VERSION);
