/**
 * Which subscription item to change, and to which price, when a paying
 * customer moves to another plan.
 *
 * Pure, so the rule can be tested without Stripe. A plan change is a change to
 * the customer's **existing** subscription — the item's price is swapped in
 * place — never a second subscription next to the first (the 13/12/2026
 * incident: PRO bought twice). Stripe's Customer Portal does the swap in its
 * `subscription_update_confirm` flow, which shows the customer the amount and
 * asks them to confirm; this module only decides what to hand it.
 */

import {
  selectCurrentSubscription,
  toCustomerSubscription,
} from "@/lib/billing/subscription-state"
import type { BillingInterval, Plan } from "@/lib/product/plans"

export type PaidPlan = Exclude<Plan, "free">

export interface PlanChangeTarget {
  subscriptionId: string
  /** The subscription item whose price is swapped. */
  itemId: string
  fromPriceId: string
  priceId: string
  fromPlan: PaidPlan
  toPlan: PaidPlan
  interval: BillingInterval
}

export type PlanChangeResolution =
  | { kind: "ready"; target: PlanChangeTarget }
  | {
      kind: "unavailable"
      reason:
        /** Nothing live with one of our prices: there is nothing to change. */
        | "no_live_subscription"
        /**
         * More than one item on the subscription. Stripe's confirm flow cannot
         * update those, and guessing which item is the plan is how a customer
         * ends up paying for two.
         */
        | "multiple_items"
        /** The plan + interval asked for has no price in this environment. */
        | "price_not_configured"
        /** They already have exactly that price. */
        | "same_price"
    }

/** The subset of a Stripe subscription object this reads. */
interface SubscriptionObject {
  id?: string | null
  status?: string | null
  created?: number | null
  items?: {
    data?: readonly {
      id?: string | null
      price?: { id?: string | null } | null
      current_period_end?: number | null
    }[]
  }
  cancel_at?: number | null
  cancel_at_period_end?: boolean | null
}

/**
 * Resolves the swap for the customer's **current** subscription — the same one
 * the webhook writes onto the profile (`selectCurrentSubscription`), so the
 * plan they change is the plan they see.
 *
 * `interval` is what the customer picked on the pricing page; left out (the
 * sales wall), the current interval is kept: a monthly PRO becomes a monthly
 * PRO+, a yearly one a yearly one. Changing two things at once from a button
 * that only promised one would be the surprise.
 */
export function resolvePlanChange(
  subscriptions: readonly unknown[],
  prices: Record<string, { plan: Plan; interval: BillingInterval }>,
  toPlan: PaidPlan,
  interval?: BillingInterval
): PlanChangeResolution {
  const objects = subscriptions as readonly SubscriptionObject[]
  const selection = selectCurrentSubscription(
    objects.map((object) => toCustomerSubscription(object)),
    prices
  )

  const currentId = selection.current?.stripeSubscriptionId
  const current = currentId ? objects.find((object) => object.id === currentId) : undefined

  if (!current || !currentId) {
    return { kind: "unavailable", reason: "no_live_subscription" }
  }

  const items = current.items?.data ?? []
  if (items.length !== 1) {
    return { kind: "unavailable", reason: "multiple_items" }
  }

  const item = items[0]
  const fromPriceId = item.price?.id ?? null
  const from = fromPriceId ? prices[fromPriceId] : undefined
  if (!item.id || !fromPriceId || !from || from.plan === "free") {
    return { kind: "unavailable", reason: "no_live_subscription" }
  }

  const targetInterval = interval ?? from.interval
  const priceId = Object.entries(prices).find(
    ([, value]) => value.plan === toPlan && value.interval === targetInterval
  )?.[0]

  if (!priceId) {
    return { kind: "unavailable", reason: "price_not_configured" }
  }

  if (priceId === fromPriceId) {
    return { kind: "unavailable", reason: "same_price" }
  }

  return {
    kind: "ready",
    target: {
      subscriptionId: currentId,
      itemId: item.id,
      fromPriceId,
      priceId,
      fromPlan: from.plan,
      toPlan,
      interval: targetInterval,
    },
  }
}
