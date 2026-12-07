// Sample Stripe-using code — the "before" state for our codemod tests.
// This file is intentionally NOT executed; it's only parsed by the AST tooling.

import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2025-08-27.basil',
});

// CASE 1: Should be rewritten — source → payment_method in paymentIntents.create
async function createPayment(sourceId: string) {
  const intent = await stripe.paymentIntents.create({
    amount: 2000,
    currency: 'usd',
    payment_method: sourceId,
  });
  return intent;
}

// CASE 2: Should be rewritten — same pattern, different call site
async function createLargePayment() {
  return stripe.paymentIntents.create({
    amount: 500000,
    currency: 'eur',
    payment_method: 'src_hardcoded_123',
    description: 'Large one-off payment',
  });
}

// CASE 3: Should NOT be rewritten — different method (customers.create)
// The word "source" appears but it's on customers.create, not paymentIntents.create
async function createCustomerWithSource(sourceId: string) {
  return stripe.customers.create({
    email: 'customer@example.com',
    source: sourceId,
  });
}

// CASE 4: Should NOT be rewritten — paymentIntents.create but no `source` key
async function createIntentWithPaymentMethod(pmId: string) {
  return stripe.paymentIntents.create({
    amount: 1000,
    currency: 'usd',
    payment_method: pmId,
  });
}

// CASE 5: Should NOT be rewritten — "source" appears only in a comment / string
async function createWithComment() {
  // This payment comes from an external source
  const msg = "source of the payment";
  return stripe.paymentIntents.create({
    amount: 300,
    currency: 'usd',
    payment_method: 'pm_test',
    description: msg,
  });
}

// CASE 6: Should be rewritten — del() → delete() on customers
async function removeCustomer(customerId: string) {
  return stripe.customers.delete(customerId);
}

// CASE 7: Should be rewritten — same pattern, inline literal id
async function removeHardcodedCustomer() {
  await stripe.customers.delete('cus_abc123');
}

// CASE 8: Should NOT be rewritten — del() but on a DIFFERENT resource (products, not customers)
async function removeProduct(productId: string) {
  return stripe.products.del(productId);
}

// CASE 9: Should NOT be rewritten — customers but DIFFERENT method (list, not del)
async function listCustomers() {
  return stripe.customers.list({ limit: 10 });
}
// CASE 10: Should be rewritten — subscriptions.create with plan parameter
async function createSubscription(customerId: string, planId: string) {
  return stripe.subscriptions.create({
    customer: customerId,
      items: [{ price: planId }]
});
}

// CASE 11: Should be rewritten — same pattern, inline string literal
async function createSubscriptionLiteral() {
  return stripe.subscriptions.create({
    customer: 'cus_xyz',
      items: [{ price: 'plan_monthly_pro' }]
});
}

// CASE 12: Should NOT be rewritten — subscriptions.create but already uses items
async function createSubscriptionAlreadyMigrated(customerId: string) {
  return stripe.subscriptions.create({
    customer: customerId,
    items: [{ price: 'price_abc' }],
  });
}

// CASE 13: Should NOT be rewritten — plan on a DIFFERENT method (list, not create)
async function listSubscriptionsByPlan(planId: string) {
  return stripe.subscriptions.list({
    plan: planId,
  });
}

// CASE 14 invariant: update-api-version NEVER downgrades. Only the YYYY-MM-DD
// date prefix is compared (the codename — basil, clover — is cosmetic), and the
// rewrite happens only when the target date is strictly later than the current one.
// CASE 14a: Should be rewritten — apiVersion bump in new Stripe(...), env var key
const stripeFromEnv = new Stripe(process.env.STRIPE_KEY!, { apiVersion: '2025-08-27.basil' });

// CASE 14b: Should be rewritten — same pattern, string literal key
const stripeFromLiteral = new Stripe('sk_test_123', { apiVersion: '2025-08-27.basil' });

// CASE 14c: Should NOT be rewritten — apiVersion in an object literal outside new Stripe(...)
const sdkConfig = { apiVersion: '2024-06-20', maxNetworkRetries: 2 };

// CASE 14d: Should NOT be rewritten — apiVersion passed to a DIFFERENT constructor
const otherClient = new OtherSdkClient('key_123', { apiVersion: '2024-06-20' });

// CASE 14e: Should NOT be rewritten — current apiVersion is NEWER than the target (no downgrade)
const stripeNewer = new Stripe('sk_test_123', { apiVersion: '2025-12-15.clover' });

// CASE 14f: Should NOT be rewritten — current apiVersion EQUALS the target
const stripeOnTarget = new Stripe('sk_test_123', { apiVersion: '2025-08-27.basil' });

// CASE 15a: Should be rewritten — plans.retrieve() → prices.retrieve(), literal id
async function getPlan() {
  return stripe.prices.retrieve('plan_abc');
}

// CASE 15b: Should be rewritten — same pattern, variable id
async function getPlanById(planId: string) {
  const plan = await stripe.prices.retrieve(planId);
  return plan;
}

// CASE 15c: Should be rewritten — plans.list() → prices.list(), no args
async function listPlans() {
  return stripe.prices.list();
}

// CASE 15d: Should be rewritten — same pattern, with params
async function listActivePlans() {
  return stripe.prices.list({ active: true, limit: 10 });
}

// CASE 15e: Should NOT be rewritten — plans.create (Prices take a different param shape)
async function createPlan() {
  return stripe.plans.create({ amount: 999, currency: 'usd', interval: 'month', product: 'prod_abc' });
}

// CASE 15f: Should NOT be rewritten — plans.update (different param shape)
async function updatePlan(planId: string) {
  return stripe.plans.update(planId, { nickname: 'Pro monthly' });
}

// CASE 15g: Should NOT be rewritten — plans.del (no safe Prices equivalent)
async function deletePlan(planId: string) {
  return stripe.plans.del(planId);
}

// CASE 15h: Should NOT be rewritten — .plans on an object that is NOT stripe
async function listOtherPlans() {
  return someOtherObject.plans.list();
}

// CASE 16a: Should be rewritten — del() → cancel() on subscriptions, inline literal id
async function cancelHardcodedSubscription() {
  await stripe.subscriptions.cancel('sub_abc123');
}

// CASE 16b: Should be rewritten — same pattern, variable id
async function cancelSubscription(subscriptionId: string) {
  return stripe.subscriptions.cancel(subscriptionId);
}

// CASE 16c: Should NOT be rewritten — subscriptions but DIFFERENT method (update, not del)
async function updateSubscription(subscriptionId: string) {
  return stripe.subscriptions.update(subscriptionId, { cancel_at_period_end: true });
}
