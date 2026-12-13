/**
 * Whether a checkout may create a new subscription.
 *
 * Pure, so the rule can be tested without Stripe. The route feeds it the plan
 * the customer already holds — the higher of what the profile says and what
 * Stripe says — because either can be the one that is behind.
 *
 * The incident this exists for (13/12/2026): a PRO customer spent the month's
 * AI orderings, saw the wall, and paid PRO again believing it bought three more.
 * Checkout happily created a second subscription on the same customer.
 */

import { PLANS, type Plan } from "@/lib/product/plans"

export type CheckoutDecision =
  | { kind: "allow" }
  /** Same plan (either interval): there is nothing to buy. */
  | { kind: "already_subscribed"; currentPlan: Exclude<Plan, "free"> }
  /**
   * A different paid plan. Changing plan is a change to the existing
   * subscription, which the Customer Portal does (with proration) — never a
   * second subscription next to the first.
   */
  | { kind: "change_plan_in_portal"; currentPlan: Exclude<Plan, "free"> }

export function higherPlan(a: Plan, b: Plan): Plan {
  return PLANS.indexOf(a) >= PLANS.indexOf(b) ? a : b
}

export function decideCheckout(
  heldPlan: Plan,
  requested: Exclude<Plan, "free">
): CheckoutDecision {
  if (heldPlan === "free") {
    return { kind: "allow" }
  }

  if (heldPlan === requested) {
    return { kind: "already_subscribed", currentPlan: heldPlan }
  }

  return { kind: "change_plan_in_portal", currentPlan: heldPlan }
}
