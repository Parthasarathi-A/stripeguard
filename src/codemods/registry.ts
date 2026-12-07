import type { CodemodRule } from './types.js';
import { renameSourceToPaymentMethod } from './rules/paymentIntents-source-to-payment-method.js';
import { renameCustomersDelToDelete } from './rules/customers-del-to-delete.js';
import { restructureSubscriptionPlanToItems } from './rules/subscriptions-plan-to-items.js';
import { renameSubscriptionsDelToCancel } from './rules/subscriptions-del-to-cancel.js';
import { updateApiVersion } from './rules/update-api-version.js';
import { renamePlansToPrices } from './rules/plans-to-prices.js';

/**
 * All codemod rules StripeGuard knows about.
 * To add a new rule:
 *   1. Create it under src/codemods/rules/
 *   2. Import it here
 *   3. Add it to the allRules array below
 * The applier will pick it up automatically.
 */
export const allRules: CodemodRule[] = [
  renameSourceToPaymentMethod,
  renameCustomersDelToDelete,
  restructureSubscriptionPlanToItems,
  renameSubscriptionsDelToCancel,
  updateApiVersion,
  renamePlansToPrices,
];

/** Look up a single rule by its id. Returns undefined if not found. */
export function getRuleById(id: string): CodemodRule | undefined {
  return allRules.find((r) => r.id === id);
}