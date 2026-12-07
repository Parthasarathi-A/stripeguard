import { CallExpression, SyntaxKind } from 'ts-morph';
import type { CodemodRule } from '../types.js';

/**
 * Rule: Rename .del() → .cancel() on stripe.subscriptions.
 *
 * stripe-node removed the `del` method on Subscriptions in favor of `cancel`.
 * Arguments and return value are identical — only the method name changes.
 *
 * Example rewrite:
 *   BEFORE: stripe.subscriptions.del('sub_123')
 *   AFTER:  stripe.subscriptions.cancel('sub_123')
 */
export const renameSubscriptionsDelToCancel: CodemodRule = {
  id: 'subscriptions-rename-del-to-cancel',
  description: 'Renames .del() to .cancel() on stripe.subscriptions calls',
  fromVersion: '11.0.0',

  matches(call: CallExpression): boolean {
    // Call expression must be `<something>.subscriptions.del(...)`
    const expression = call.getExpression();
    if (!expression.isKind(SyntaxKind.PropertyAccessExpression)) return false;

    // The method name must be `del`
    if (expression.getName() !== 'del') return false;

    // The receiver's last segment must be `subscriptions`
    const inner = expression.getExpression();
    if (!inner.isKind(SyntaxKind.PropertyAccessExpression)) return false;
    if (inner.getName() !== 'subscriptions') return false;

    return true;
  },

  apply(call: CallExpression): void {
    const expression = call.getExpression();
    if (!expression.isKind(SyntaxKind.PropertyAccessExpression)) return;

    // Rename the method identifier `del` → `cancel`
    expression.getNameNode().replaceWithText('cancel');
  },
};
