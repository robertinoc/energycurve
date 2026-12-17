import "server-only"

import {
  toCustomerSubscription,
  type CustomerSubscription,
} from "@/lib/billing/subscription-state"
import { logWarn } from "@/lib/observability/logger"

/**
 * Everything Stripe holds for one customer, read-only.
 *
 * Both the checkout guard and the webhook decide from this list rather than
 * from the profile row or from a single event: the profile can lag (a webhook
 * not delivered yet), and an event only describes one subscription while the
 * question is always about the customer as a whole.
 *
 * Typed structurally so tests can hand in a fake without the SDK.
 */
export interface SubscriptionLister {
  subscriptions: {
    list: (params: {
      customer: string
      status: "all"
      limit: number
    }) => Promise<{ data: readonly unknown[]; has_more: boolean }>
  }
}

/** One page is plenty: a customer with 100 subscriptions is its own incident. */
const PAGE_SIZE = 100

/**
 * The raw subscription objects, for callers that need more than the plan —
 * changing plan needs the subscription **item** id, which the reduced
 * `CustomerSubscription` does not carry.
 */
export async function listCustomerSubscriptionObjects(
  stripe: SubscriptionLister,
  customerId: string
): Promise<readonly unknown[]> {
  const page = await stripe.subscriptions.list({
    customer: customerId,
    // "all" includes canceled ones: the webhook needs to see that the deleted
    // subscription is gone, not merely absent.
    status: "all",
    limit: PAGE_SIZE,
  })

  if (page.has_more) {
    logWarn("billing.customer_subscriptions_truncated", { customerId, pageSize: PAGE_SIZE })
  }

  return page.data
}

export async function listCustomerSubscriptions(
  stripe: SubscriptionLister,
  customerId: string
): Promise<CustomerSubscription[]> {
  const objects = await listCustomerSubscriptionObjects(stripe, customerId)

  return objects.map((item) =>
    toCustomerSubscription(item as Parameters<typeof toCustomerSubscription>[0])
  )
}
