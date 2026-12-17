import "server-only"

import type Stripe from "stripe"

import {
  listCustomerSubscriptionObjects,
  type SubscriptionLister,
} from "@/lib/billing/customer-subscriptions"
import { resolvePlanChange, type PaidPlan } from "@/lib/billing/plan-change"
import { logInfo, logWarn } from "@/lib/observability/logger"
import type { BillingInterval, Plan } from "@/lib/product/plans"

/** Typed structurally so tests can hand in a fake without the SDK. */
export interface PortalStripe extends SubscriptionLister {
  billingPortal: {
    sessions: {
      create: (
        params: Stripe.BillingPortal.SessionCreateParams
      ) => Promise<{ url: string }>
    }
  }
}

export interface PlanChangePortalSession {
  url: string
  /**
   * `update_confirm`: Stripe's page that shows the new plan, what it costs and
   * a Confirm button, for the customer's existing subscription.
   * `portal_home`: the ordinary portal, where they pick the plan themselves —
   * the fallback whenever the direct page can't be built.
   */
  flow: "update_confirm" | "portal_home"
}

/**
 * Opens the billing portal straight on "change to this plan, confirm".
 *
 * One click from a wall or a pricing card to Stripe's confirmation, instead of
 * the portal's home page and two more screens to find the plan. Nothing is
 * charged until the customer presses Confirm on Stripe's page, and the
 * subscription that changes is the one they already have — never a second
 * checkout.
 *
 * Proration is whatever the portal configuration says
 * (`features.subscription_update.proration_behavior`, set by
 * scripts/create-portal-config.mjs to `create_prorations`); this function
 * does not choose a policy of its own. Stripe's confirmation page shows the
 * resulting amount before anything happens.
 *
 * Never worse than before: if the subscription can't be resolved, or Stripe
 * refuses the flow (a price missing from the configuration's products, an
 * account whose configuration has `subscription_update` off), it falls back to
 * the plain portal, which is what this route opened until now. Only a failure
 * of that plain session reaches the caller.
 */
export async function createPlanChangePortalSession({
  stripe,
  customerId,
  prices,
  configurationId,
  returnUrl,
  toPlan,
  interval,
}: {
  stripe: PortalStripe
  customerId: string
  prices: Record<string, { plan: Plan; interval: BillingInterval }>
  configurationId: string | null
  returnUrl: string
  toPlan: PaidPlan
  interval?: BillingInterval
}): Promise<PlanChangePortalSession> {
  const base = {
    customer: customerId,
    return_url: returnUrl,
    // Pinned for the same reason as in app/api/billing/portal: the account's
    // default configuration is shared with StageLink.
    ...(configurationId ? { configuration: configurationId } : {}),
  }

  const resolution = resolvePlanChange(
    await listCustomerSubscriptionObjects(stripe, customerId),
    prices,
    toPlan,
    interval
  )

  if (resolution.kind === "ready") {
    const { target } = resolution

    try {
      const session = await stripe.billingPortal.sessions.create({
        ...base,
        flow_data: {
          type: "subscription_update_confirm",
          subscription_update_confirm: {
            subscription: target.subscriptionId,
            items: [{ id: target.itemId, price: target.priceId, quantity: 1 }],
          },
          // Stripe's own "plan updated" page, with a link back to return_url.
          // Not a redirect to /dashboard?checkout=success: the webhook may not
          // have landed yet, and the banner would welcome them to the old plan.
          after_completion: { type: "hosted_confirmation" },
        },
      })

      logInfo("billing.portal.plan_change_opened", {
        customerId,
        subscriptionId: target.subscriptionId,
        fromPlan: target.fromPlan,
        toPlan: target.toPlan,
        interval: target.interval,
      })

      return { url: session.url, flow: "update_confirm" }
    } catch (error) {
      logWarn("billing.portal.plan_change_fallback", {
        customerId,
        reason: "stripe_rejected_flow",
        toPlan,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  } else {
    logWarn("billing.portal.plan_change_fallback", {
      customerId,
      reason: resolution.reason,
      toPlan,
    })
  }

  const session = await stripe.billingPortal.sessions.create(base)
  return { url: session.url, flow: "portal_home" }
}
