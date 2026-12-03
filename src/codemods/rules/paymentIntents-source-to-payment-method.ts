import { CallExpression, SyntaxKind } from 'ts-morph';
import type { CodemodRule } from '../types.js';

/**
 * Rule: Rename `source` → `payment_method` in stripe.paymentIntents.create() calls.
 *
 * Stripe deprecated the `source` parameter on PaymentIntents in favor of
 * `payment_method`. The data flow is identical (value stays the same), only
 * the key name changes.
 *
 * Example rewrite:
 *   BEFORE: stripe.paymentIntents.create({ amount: 2000, source: 'src_123' })
 *   AFTER:  stripe.paymentIntents.create({ amount: 2000, payment_method: 'src_123' })
 */
export const renameSourceToPaymentMethod: CodemodRule = {
  id: 'paymentIntents-rename-source-to-payment-method',
  description: 'Renames the `source` parameter to `payment_method` in stripe.paymentIntents.create() calls',
  fromVersion: '12.0.0', // Stripe Node SDK version that deprecated `source` on PaymentIntents

  matches(call: CallExpression): boolean {
    // Step 1: the call must be `<something>.paymentIntents.create(...)`
    const expression = call.getExpression();
    if (!expression.isKind(SyntaxKind.PropertyAccessExpression)) return false;

    // The outer property-access gives us `.create`
    if (expression.getName() !== 'create') return false;

    // One level deeper: the thing before `.create` must be `.paymentIntents`
    const inner = expression.getExpression();
    if (!inner.isKind(SyntaxKind.PropertyAccessExpression)) return false;
    if (inner.getName() !== 'paymentIntents') return false;

    // Step 2: the first argument must be an object literal containing `source`
    const args = call.getArguments();
    if (args.length === 0) return false;

    const firstArg = args[0];
    if (!firstArg.isKind(SyntaxKind.ObjectLiteralExpression)) return false;

    const sourceProperty = firstArg.getProperty('source');
    return sourceProperty !== undefined;
  },

  apply(call: CallExpression): void {
    // We only reach here if matches() returned true, so these casts are safe.
    const firstArg = call.getArguments()[0];
    if (!firstArg.isKind(SyntaxKind.ObjectLiteralExpression)) return;

    const sourceProperty = firstArg.getProperty('source');
    if (!sourceProperty?.isKind(SyntaxKind.PropertyAssignment)) return;

    // Replace just the property name identifier.
    // This leaves the value, trailing comma, and any other properties untouched.
    sourceProperty.getNameNode().replaceWithText('payment_method');
  },
};