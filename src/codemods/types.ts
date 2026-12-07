import type { CallExpression, NewExpression } from 'ts-morph';

/**
 * A codemod rule describes ONE specific breaking change in the Stripe SDK
 * and how to rewrite code affected by it.
 *
 * A rule has three parts:
 *  - A SELECTOR (`matches`) that tests whether a given call is affected
 *  - A TRANSFORM (`apply`) that mutates the AST to produce the new form
 *  - METADATA (id, description, versions) for logging and PR descriptions
 */
export interface CodemodRule {
  /** Unique, stable identifier. Convention: kebab-case, descriptive.
   *  e.g. "paymentIntents-rename-source-to-payment-method" */
  id: string;

  /** Human-readable one-line description of what the rule does. */
  description: string;

  /** The Stripe SDK version (or API version) that introduced this breaking change.
   *  Used in PR descriptions so users know why the rewrite is needed. */
  fromVersion: string;

  /** Which AST node the engine hands to `matches`/`apply`:
   *   - 'call' (default) → CallExpression, e.g. `stripe.customers.del(id)`
   *   - 'new'            → NewExpression,  e.g. `new Stripe(key, { ... })`
   *  Omit for call rules — existing rules rely on the default. */
  kind?: 'call' | 'new';

  /** Predicate: does this call match the pattern this rule rewrites?
   *  Receives a CallExpression, or a NewExpression when `kind === 'new'`.
   *  MUST be pure — do not mutate the call here. */
  matches(call: CallExpression | NewExpression): boolean;

  /** Mutate the given call in-place to apply the rewrite.
   *  Only called when `matches(call)` returns true.
   *  ts-morph mutations update the underlying source file immediately. */
  apply(call: CallExpression | NewExpression): void;
}

/**
 * Summary of what happened when a rule (or set of rules) ran on one file.
 */
export interface RuleApplication {
  /** The rule's id */
  ruleId: string;
  /** Repo-relative file path that was changed */
  file: string;
  /** 1-indexed line of the call that was rewritten */
  line: number;
  /** The original snippet (before) */
  before: string;
  /** The rewritten snippet (after) */
  after: string;
}