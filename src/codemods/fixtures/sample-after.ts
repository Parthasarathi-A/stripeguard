// Sample Stripe-using code — the "before" state for our codemod tests.
// This file is intentionally NOT executed; it's only parsed by the AST tooling.

import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2024-06-20',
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
