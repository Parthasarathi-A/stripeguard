import { CallExpression, SyntaxKind } from 'ts-morph';
import type { CodemodRule } from '../types.js';

/**
 * Rule: Rename stripe.plans → stripe.prices for .retrieve() and .list() ONLY.
 *
 * Stripe replaced Plans with Prices. Read calls are a safe rename: a legacy
 * plan can be read through the Prices API using the same ID, and `list`
 * pagination params are shared.
 *
 * Example rewrite:
 *   BEFORE: stripe.plans.retrieve('plan_abc')
 *   AFTER:  stripe.prices.retrieve('plan_abc')
 *
 * DELIBERATELY EXCLUDED: .create(), .update(), .del()
 *   Plans and Prices take different parameter shapes (e.g. Plans use
 *   `amount` + `interval`, Prices use `unit_amount` + `recurring: { interval }`
 *   + `product`). Renaming the namespace alone would turn working code into
 *   calls the Stripe API rejects, so those call sites are left untouched.
 *   TODO: add a separate rule that rewrites create/update params into the
 *   Prices shape, then extend coverage to those methods.
 *
 * Scope: only the `stripe` identifier receiver (`stripe.plans.*`), so
 * unrelated objects that happen to have a `plans` property are never touched.
 */
const SAFE_METHODS = new Set(['retrieve', 'list']);

export const renamePlansToPrices: CodemodRule = {
  id: 'plans-rename-to-prices',
  description: 'Renames stripe.plans.retrieve()/list() to stripe.prices.retrieve()/list()',
  fromVersion: '8.0.0',

  matches(call: CallExpression): boolean {
    // Call expression must be `stripe.plans.<retrieve|list>(...)`
    const expression = call.getExpression();
    if (!expression.isKind(SyntaxKind.PropertyAccessExpression)) return false;

    // The method name must be a read method (see DELIBERATELY EXCLUDED above)
    if (!SAFE_METHODS.has(expression.getName())) return false;

    // The receiver must be `<x>.plans` ...
    const inner = expression.getExpression();
    if (!inner.isKind(SyntaxKind.PropertyAccessExpression)) return false;
    if (inner.getName() !== 'plans') return false;

    // ... where <x> is the bare identifier `stripe`
    const receiver = inner.getExpression();
    return receiver.isKind(SyntaxKind.Identifier) && receiver.getText() === 'stripe';
  },

  apply(call: CallExpression): void {
    const expression = call.getExpression();
    if (!expression.isKind(SyntaxKind.PropertyAccessExpression)) return;
    const inner = expression.getExpression();
    if (!inner.isKind(SyntaxKind.PropertyAccessExpression)) return;

    // Rename the namespace identifier `plans` → `prices`
    inner.getNameNode().replaceWithText('prices');
  },
};
