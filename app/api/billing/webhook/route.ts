import { NextResponse } from "next/server"
import type Stripe from "stripe"

import {
  classifyPlanTransition,
  isReportableTransition,
} from "@/lib/analytics/billing-events"
import { captureServerEvent } from "@/lib/analytics/posthog-server"
import { getBillingConfig } from "@/lib/billing/config"
import { listCustomerSubscriptions } from "@/lib/billing/customer-subscriptions"
import {
  canceledSubscription,
  cancellationFeedbackOf,
  customerIdOf,
  isHandledEvent,
  resolveSubscription,
  selectCurrentSubscription,
  toCustomerSubscription,
  type CustomerSubscription,
  type ResolvedSubscription,
} from "@/lib/billing/subscription-state"
import { logError, logInfo, logWarn } from "@/lib/observability/logger"
import { isPlan } from "@/lib/product/plans"
import {
  applySubscription,
  attachStripeCustomer,
  claimBillingEvent,
  findProfileIdByStripeCustomer,
  getProfileBilling,
} from "@/services/billing-service"
import { sendPaymentFailedNotice } from "@/services/payment-failed-email-service"
import { sendPurchaseConfirmation } from "@/services/purchase-email-service"
import type { Json } from "@/types/database"

export const dynamic = "force-dynamic"

/**
 * Stripe webhook — the **only** thing that grants or revokes paid entitlement.
 *
 * Three rules this file exists to enforce:
 *
 * 1. **Verify the signature before trusting a byte.** Anyone can POST here.
 * 2. **Be idempotent.** Stripe retries on any non-2xx and can deliver the same
 *    event twice even after a success.
 * 3. **Return 2xx for anything we understand**, including events we ignore —
 *    a non-2xx makes Stripe retry the same event for days.
 */

/**
 * Finds our profile for an event: the id we stamped on the object when creating
 * the checkout session, else a lookup by Stripe customer id.
 */
async function resolveProfileId(
  metadataProfileId: string | null | undefined,
  customerId: string | null
): Promise<string | null> {
  if (metadataProfileId) {
    return metadataProfileId
  }

  return customerId ? findProfileIdByStripeCustomer(customerId) : null
}

/**
 * The listing, with the event's own subscription folded in.
 *
 * The list is normally fresher than the event, so it wins — with one exception:
 * a `deleted` event is final, and a list read a moment too early may still show
 * that subscription active. Trusting the list there would resurrect it.
 */
function mergeEventIntoListing(
  listed: readonly CustomerSubscription[],
  fromEvent: CustomerSubscription,
  eventType: string
): CustomerSubscription[] {
  const others = listed.filter((item) => item.id !== fromEvent.id)
  const listedVersion = listed.find((item) => item.id === fromEvent.id)

  if (eventType === "customer.subscription.deleted") {
    return [...others, { ...(listedVersion ?? fromEvent), status: "canceled" }]
  }

  return [...others, listedVersion ?? fromEvent]
}

export async function POST(request: Request) {
  const config = getBillingConfig()
  if (!config) {
    return NextResponse.json(
      { error: "Billing is not configured." },
      { status: 503 }
    )
  }

  const signature = request.headers.get("stripe-signature")
  if (!signature) {
    // Logged, where it previously was not. A *bad* signature already emitted
    // `billing.webhook.bad_signature`; a request with no signature header at all
    // returned 400 in silence — and that is the shape of the ordinary probe,
    // someone POSTing at a known billing path to see what answers. A burst of
    // these was invisible while a burst of the other was alertable, which is the
    // wrong way round: the unsigned one is the cheaper attack to run.
    logWarn("billing.webhook.missing_signature", {
      contentLength: request.headers.get("content-length"),
    })

    return NextResponse.json({ error: "Missing signature." }, { status: 400 })
  }

  // The raw body is required: signature verification is over exact bytes, so
  // it must be read as text and never parsed first.
  const rawBody = await request.text()

  let event: Stripe.Event
  try {
    event = config.stripe.webhooks.constructEvent(
      rawBody,
      signature,
      config.webhookSecret
    )
  } catch (error) {
    // A bad signature is either a misconfigured secret or a forgery. 400 tells
    // Stripe not to bother retrying.
    logWarn("billing.webhook.bad_signature", {
      error: error instanceof Error ? error.message : String(error),
    })
    return NextResponse.json({ error: "Invalid signature." }, { status: 400 })
  }

  if (!isHandledEvent(event.type)) {
    // Acknowledged on purpose: Stripe sends dozens of types we don't care about
    // and would retry each one until it got a 2xx.
    return NextResponse.json({ received: true, ignored: event.type })
  }

  try {
    let profileId: string | null = null

    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session
      const customerId = customerIdOf(session.customer)

      profileId = await resolveProfileId(
        session.client_reference_id ?? session.metadata?.profile_id,
        customerId
      )

      if (!profileId) {
        // Nothing to attribute this to. Acknowledge so Stripe stops retrying,
        // but make it loud — it means checkout was created without our metadata.
        logError(
          "billing.webhook.unattributable",
          new Error("checkout.session.completed without a resolvable profile"),
          { eventId: event.id }
        )
        return NextResponse.json({ received: true, unattributed: true })
      }

      if (!(await claimBillingEvent(event.id, event.type, profileId, event as unknown as Json))) {
        return NextResponse.json({ received: true, duplicate: true })
      }

      // Persist the customer link; the subscription.* events that follow carry
      // the authoritative plan and will land through the branch below.
      if (customerId) {
        await attachStripeCustomer(profileId, customerId)
      }

      logInfo("billing.webhook.checkout_completed", { profileId })
      return NextResponse.json({ received: true })
    }

    if (event.type === "invoice.payment_failed") {
      const invoice = event.data.object as Stripe.Invoice
      const customerId = customerIdOf(invoice.customer)

      profileId = await resolveProfileId(undefined, customerId)

      if (!profileId) {
        // An invoice we can't attribute is not worth a retry loop: the
        // subscription events carry the authority, and this branch only sends an
        // email. Loud, then acknowledged.
        logError(
          "billing.webhook.unattributable",
          new Error("invoice.payment_failed without a resolvable profile"),
          { eventId: event.id }
        )
        return NextResponse.json({ received: true, unattributed: true })
      }

      if (!(await claimBillingEvent(event.id, event.type, profileId, event as unknown as Json))) {
        return NextResponse.json({ received: true, duplicate: true })
      }

      const current = await getProfileBilling(profileId)
      const purchased = isPlan(current.plan) ? current.plan : "free"

      // `next_payment_attempt` is Stripe telling us whether it will try again. Null
      // means it has given up, which is the difference between "nothing changes for
      // you today" and "your plan is off" — the only question the reader has, and
      // the one thing this email must not get wrong in either direction.
      const retriesExhausted = invoice.next_payment_attempt === null

      captureServerEvent(profileId, "payment_failed", {
        plan: purchased,
        retriesExhausted,
      })

      // Deliberately does NOT write plan or status. The subscription.updated event
      // that accompanies this is the authority on both; two writers for one fact is
      // how they end up disagreeing.
      await sendPaymentFailedNotice(profileId, purchased, retriesExhausted)

      logInfo("billing.webhook.payment_failed", {
        profileId,
        plan: purchased,
        retriesExhausted,
      })
      return NextResponse.json({ received: true })
    }

    const subscription = event.data.object as Stripe.Subscription
    const customerId = customerIdOf(subscription.customer)

    profileId = await resolveProfileId(
      subscription.metadata?.profile_id,
      customerId
    )

    if (!profileId) {
      logError(
        "billing.webhook.unattributable",
        new Error(`${event.type} without a resolvable profile`),
        { eventId: event.id }
      )
      return NextResponse.json({ received: true, unattributed: true })
    }

    if (!(await claimBillingEvent(event.id, event.type, profileId, event as unknown as Json))) {
      return NextResponse.json({ received: true, duplicate: true })
    }

    // The profile reflects the customer's *current* subscription, chosen from
    // everything Stripe holds for them — not the subscription this event
    // happens to be about. With two live subscriptions on one customer (the
    // 13/12/2026 incident), applying the event directly meant that cancelling
    // the duplicate sent a customer who was still paying to FREE, and that any
    // `updated` from the non-current one overwrote the current one.
    //
    // A failure to list throws into the 500 below, and Stripe retries: better
    // a delayed write than one decided from half the picture.
    const eventSubscription = toCustomerSubscription(subscription)
    const listed = customerId
      ? await listCustomerSubscriptions(config.stripe, customerId)
      : []
    const holdings = mergeEventIntoListing(listed, eventSubscription, event.type)
    const selection = selectCurrentSubscription(holdings, config.prices)

    if (selection.liveIds.length > 1) {
      // Its own name, so it can be alerted on and counted. Ids only: the
      // runbook (docs/runbooks/suscripciones-duplicadas.md) starts from these.
      logWarn("billing.duplicate_active_subscriptions", {
        profileId,
        customerId,
        liveSubscriptionIds: selection.liveIds,
        currentSubscriptionId: selection.current?.stripeSubscriptionId ?? null,
        eventSubscriptionId: subscription.id,
        eventType: event.type,
        eventId: event.id,
      })
    }

    if (
      selection.current &&
      selection.current.stripeSubscriptionId !== subscription.id
    ) {
      logInfo("billing.webhook.non_current_subscription_event", {
        profileId,
        eventType: event.type,
        eventSubscriptionId: subscription.id,
        currentSubscriptionId: selection.current.stripeSubscriptionId,
      })
    }

    if (!selection.current && event.type === "customer.subscription.deleted") {
      // Nothing live is left: this deletion really is the end of the plan.
      const current = await getProfileBilling(profileId)
      const purchased = isPlan(current.plan) ? current.plan : "free"
      const feedback =
        cancellationFeedbackOf(subscription) ?? current.cancellationFeedback

      // The only churn signal we ever get, and it arrives once. Captured before
      // the write so a failure to persist still leaves the event recorded.
      captureServerEvent(profileId, "subscription_ended", {
        plan: purchased,
        reason: feedback,
      })
      // Carry the reason across: the deleted event may not repeat it, and it's
      // the only churn signal we get.
      await applySubscription(
        profileId,
        canceledSubscription(purchased, feedback)
      )
      logInfo("billing.webhook.subscription_canceled", { profileId })
      return NextResponse.json({ received: true })
    }

    // With nothing live (an `updated` to unpaid/incomplete/canceled and no
    // other subscription), the event's own subscription is the truth, exactly
    // as before this change.
    const resolved: ResolvedSubscription =
      selection.current ?? resolveSubscription(eventSubscription, config.prices)

    // Read before the write: after applySubscription the previous plan is gone,
    // and without it "they're on PRO" can't be told apart from "they just bought
    // PRO", "they came back", or "they stepped down from PRO+".
    const previous = await getProfileBilling(profileId)
    const transition = classifyPlanTransition(
      isPlan(previous.plan) ? previous.plan : "free",
      resolved.plan,
      resolved.status
    )

    await applySubscription(profileId, resolved)

    if (isReportableTransition(transition)) {
      captureServerEvent(profileId, transition, {
        plan: resolved.plan,
        previousPlan: previous.plan,
        status: resolved.status,
      })
    }

    // Only when someone becomes, or becomes more of, a paying customer. Not on
    // renewals — Stripe sends its own receipts and a second monthly email from
    // us would be the kind of noise people mute the sender over. Awaited rather
    // than fired off because a serverless function can be frozen the moment it
    // responds, which would drop the send; it can't throw, so it can't turn a
    // mail problem into a Stripe retry of the subscription write.
    if (transition === "subscription_started" || transition === "plan_upgraded") {
      await sendPurchaseConfirmation(
        profileId,
        resolved.plan,
        transition === "plan_upgraded"
      )
    }

    logInfo("billing.webhook.subscription_applied", {
      profileId,
      plan: resolved.plan,
      status: resolved.status,
    })

    return NextResponse.json({ received: true })
  } catch (error) {
    // A 500 here is deliberate: Stripe will retry, which is what we want when
    // the failure was ours (a DB blip) rather than the payload's.
    logError("billing.webhook.failed", error, { eventId: event.id })
    return NextResponse.json({ error: "Handler failed." }, { status: 500 })
  }
}
