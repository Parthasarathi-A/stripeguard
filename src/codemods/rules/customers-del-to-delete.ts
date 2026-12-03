import { CallExpression, SyntaxKind } from 'ts-morph';
import type { CodemodRule } from '../types.js';

/**
 * Rule: Rename .del() → .delete() on stripe.customers.
 *
 * Stripe deprecated the `del` alias in favor of `delete` on Customers.
 * Arguments and return value are identical — only the method name changes.
 *
 * Example rewrite:
 *   BEFORE: stripe.customers.del('cus_123')
 *   AFTER:  stripe.customers.delete('cus_123')
 */
export const renameCustomersDelToDelete: CodemodRule = {
  id: 'customers-rename-del-to-delete',
  description: 'Renames .del() to .delete() on stripe.customers calls',
  fromVersion: '11.0.0',

  matches(call: CallExpression): boolean {
    // Call expression must be `<something>.customers.del(...)`
    const expression = call.getExpression();
    if (!expression.isKind(SyntaxKind.PropertyAccessExpression)) return false;

    // The method name must be `del`
    if (expression.getName() !== 'del') return false;

    // The receiver's last segment must be `customers`
    const inner = expression.getExpression();
    if (!inner.isKind(SyntaxKind.PropertyAccessExpression)) return false;
    if (inner.getName() !== 'customers') return false;

    return true;
  },

  apply(call: CallExpression): void {
    const expression = call.getExpression();
    if (!expression.isKind(SyntaxKind.PropertyAccessExpression)) return;

    // Rename the method identifier `del` → `delete`
    expression.getNameNode().replaceWithText('delete');
  },
};