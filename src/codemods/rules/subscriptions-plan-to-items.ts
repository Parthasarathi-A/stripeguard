import { CallExpression, SyntaxKind } from 'ts-morph';
import type { CodemodRule } from '../types.js';

/**
 * Rule: Restructure stripe.subscriptions.create() argument — `plan` → `items: [{ price }]`.
 *
 * Stripe deprecated the top-level `plan` parameter on Subscriptions when they
 * introduced the Prices resource (replacing Plans). The migration moves the
 * plan ID into an items array, wrapped as a price field.
 *
 * Example rewrite:
 *   BEFORE: stripe.subscriptions.create({ customer: 'cus_123', plan: 'plan_abc' })
 *   AFTER:  stripe.subscriptions.create({ customer: 'cus_123', items: [{ price: 'plan_abc' }] })
 *
 * NOTE: value preservation — the plan's value (whether a string literal, a
 * variable, or an expression) is captured and dropped into the new `price`
 * field as-is. No evaluation, no stringification.
 */
export const restructureSubscriptionPlanToItems: CodemodRule = {
  id: 'subscriptions-plan-to-items',
  description: 'Restructures stripe.subscriptions.create() to use items[{price}] instead of the deprecated plan parameter',
  fromVersion: '10.0.0',

  matches(call: CallExpression): boolean {
    // Must be `<something>.subscriptions.create(...)`
    const expression = call.getExpression();
    if (!expression.isKind(SyntaxKind.PropertyAccessExpression)) return false;
    if (expression.getName() !== 'create') return false;

    const inner = expression.getExpression();
    if (!inner.isKind(SyntaxKind.PropertyAccessExpression)) return false;
    if (inner.getName() !== 'subscriptions') return false;

    // First arg must be an object literal with a `plan` property
    const args = call.getArguments();
    if (args.length === 0) return false;
    const firstArg = args[0];
    if (!firstArg.isKind(SyntaxKind.ObjectLiteralExpression)) return false;

    const planProp = firstArg.getProperty('plan');
    if (!planProp) return false;

    // Safety: if the caller ALREADY has an `items` key, bail — merging the two is risky
    const itemsProp = firstArg.getProperty('items');
    if (itemsProp) return false;

    return true;
  },

  apply(call: CallExpression): void {
    const firstArg = call.getArguments()[0];
    if (!firstArg.isKind(SyntaxKind.ObjectLiteralExpression)) return;

    const planProp = firstArg.getProperty('plan');
    if (!planProp?.isKind(SyntaxKind.PropertyAssignment)) return;

    // Capture the value text (could be a string literal, identifier, call, etc.)
    const planValueText = planProp.getInitializer()?.getText();
    if (!planValueText) return;

    // Remove the deprecated property
    planProp.remove();

    // Insert the new nested shape with the captured value transplanted in
    firstArg.addPropertyAssignment({
      name: 'items',
      initializer: `[{ price: ${planValueText} }]`,
    });
  },
};