import { beforeEach, describe, expect, it, vi } from "vitest"
import Stripe from "stripe"

import {
  selectCurrentSubscription,
  type CustomerSubscription,
} from "@/lib/billing/subscription-state"

import {
  createFakeSupabase,
  type FakeSupabase,
} from "./helpers/supabase-fake"

/**
 * A customer with two live subscriptions, and what each webhook event may do
 * to their profile.
 *
 * The incident (13/12/2026): a PRO customer spent the month's three AI
 * orderings, read the wall, and paid PRO again believing it bought three more.
 * Two "EnergyCurve PRO" subscriptions, created 04/12 and 11/12, both active on
 * one Stripe customer. The webhook applied whatever event arrived last, so
 * cancelling the duplicate — the obvious fix — would have sent a customer who
 * is still paying to FREE.
 *
 * The rule pinned here: **the profile reflects the customer's current
 * subscription, chosen from everything Stripe holds for that customer, never
 * the event that happened to arrive.**
 */

const PRICES = {
  price_pro_m: { plan: "pro" as const, interval: "monthly" as const },
  price_plus_m: { plan: "pro_plus" as const, interval: "monthly" as const },
}

// 04/12/2026 and 11/12/2026, the two real creation dates.
const DEC_04 = Date.UTC(2026, 11, 4) / 1000
const DEC_11 = Date.UTC(2026, 11, 11) / 1000
const JAN_04 = Date.UTC(2027, 0, 4) / 1000
const JAN_11 = Date.UTC(2027, 0, 11) / 1000

function sub(
  id: string,
  overrides: Partial<CustomerSubscription> = {}
): CustomerSubscription {
  return {
    id,
    status: "active",
    priceIds: ["price_pro_m"],
    created: DEC_04,
    currentPeriodEnd: JAN_04,
    cancelAt: null,
    cancellationFeedback: null,
    ...overrides,
  }
}

describe("choosing the current subscription", () => {
  it("picks the oldest of two identical PRO subscriptions", () => {
    const selection = selectCurrentSubscription(
      [
        sub("sub_new", { created: DEC_11, currentPeriodEnd: JAN_11 }),
        sub("sub_old", { created: DEC_04 }),
      ],
      PRICES
    )

    expect(selection.current?.stripeSubscriptionId).toBe("sub_old")
    expect(selection.current?.plan).toBe("pro")
    expect(selection.liveIds.sort()).toEqual(["sub_new", "sub_old"])
  })

  it("prefers the higher plan over the older one", () => {
    const selection = selectCurrentSubscription(
      [
        sub("sub_pro", { created: DEC_04 }),
        sub("sub_plus", { created: DEC_11, priceIds: ["price_plus_m"] }),
      ],
      PRICES
    )

    expect(selection.current?.stripeSubscriptionId).toBe("sub_plus")
    expect(selection.current?.plan).toBe("pro_plus")
  })

  it("at equal plan, prefers the one that is not scheduled to end", () => {
    // Otherwise a customer who cancelled the older one would read "your PRO
    // ends on 4 January" while the other subscription keeps renewing.
    const selection = selectCurrentSubscription(
      [
        sub("sub_old", { created: DEC_04, cancelAt: JAN_04 }),
        sub("sub_new", { created: DEC_11 }),
      ],
      PRICES
    )

    expect(selection.current?.stripeSubscriptionId).toBe("sub_new")
  })

  it("treats past_due as live: Stripe is still retrying", () => {
    const selection = selectCurrentSubscription(
      [sub("sub_retrying", { status: "past_due" }), sub("sub_dead", { status: "canceled" })],
      PRICES
    )

    expect(selection.current?.stripeSubscriptionId).toBe("sub_retrying")
    expect(selection.liveIds).toEqual(["sub_retrying"])
  })

  it("ignores a subscription whose price is not EnergyCurve's", () => {
    // The Stripe account is shared with StageLink; a price we don't recognise
    // must never become someone's current EnergyCurve plan.
    const selection = selectCurrentSubscription(
      [sub("sub_foreign", { priceIds: ["price_stagelink"] })],
      PRICES
    )

    expect(selection.current).toBeNull()
    expect(selection.liveIds).toEqual([])
  })

  it("returns nothing current when every subscription has ended", () => {
    const selection = selectCurrentSubscription(
      [sub("sub_a", { status: "canceled" }), sub("sub_b", { status: "incomplete_expired" })],
      PRICES
    )

    expect(selection.current).toBeNull()
  })
})

// ---------------------------------------------------------------------------
// The webhook, end to end, with a real signature and a fake Stripe list.

const WEBHOOK_SECRET = "whsec_test_duplicate_subscriptions"
const stripe = new Stripe("sk_test_not_a_real_key")

let fake: FakeSupabase
let stripeHolds: Record<string, unknown>[] = []

const logWarn = vi.fn()

vi.mock("@/lib/supabase/server", () => ({
  getSupabaseAdminClient: () => fake,
}))
vi.mock("@/lib/observability/logger", () => ({
  logError: vi.fn(),
  logInfo: vi.fn(),
  logWarn: (...args: unknown[]) => logWarn(...args),
}))
vi.mock("@/lib/analytics/posthog-server", () => ({ captureServerEvent: vi.fn() }))
vi.mock("@/services/purchase-email-service", () => ({
  sendPurchaseConfirmation: vi.fn(async () => undefined),
}))
vi.mock("@/services/payment-failed-email-service", () => ({
  sendPaymentFailedNotice: vi.fn(async () => undefined),
}))
vi.mock("@/lib/billing/config", () => ({
  getBillingConfig: () => ({
    stripe,
    webhookSecret: WEBHOOK_SECRET,
    prices: PRICES,
    portalConfigurationId: null,
  }),
}))

const { POST } = await import("@/app/api/billing/webhook/route")

/** A Stripe subscription object, in the shape the API sends it. */
function stripeSub(
  id: string,
  {
    status = "active",
    price = "price_pro_m",
    created = DEC_04,
    periodEnd = JAN_04,
    cancelAt = null as number | null,
  } = {}
) {
  return {
    id,
    object: "subscription",
    customer: "cus_dup",
    status,
    created,
    cancel_at: cancelAt,
    metadata: { profile_id: "profile-dup" },
    items: { data: [{ price: { id: price }, current_period_end: periodEnd }] },
  }
}

function signedEvent(id: string, type: string, object: unknown) {
  const payload = JSON.stringify({ id, type, data: { object } })
  const signature = stripe.webhooks.generateTestHeaderString({
    payload,
    secret: WEBHOOK_SECRET,
  })

  return new Request("https://energycurve.app/api/billing/webhook", {
    method: "POST",
    headers: { "stripe-signature": signature, "content-type": "application/json" },
    body: payload,
  })
}

function profile() {
  return fake.tables.profiles.find((row) => row.id === "profile-dup") ?? {}
}

beforeEach(() => {
  logWarn.mockClear()
  stripeHolds = []
  vi.spyOn(stripe.subscriptions, "list").mockImplementation((async () => ({
    object: "list",
    data: stripeHolds,
    has_more: false,
  })) as unknown as typeof stripe.subscriptions.list)

  // The real state on 13/12: PRO, and the profile currently pointing at the
  // newer subscription, because its events were the last to arrive.
  fake = createFakeSupabase({
    billing_events: [],
    profiles: [
      {
        id: "profile-dup",
        email: "dj@example.com",
        plan: "pro",
        plan_status: "active",
        plan_current_period_end: new Date(JAN_11 * 1000).toISOString(),
        stripe_customer_id: "cus_dup",
        stripe_subscription_id: "sub_new",
        plan_cancel_at: null,
        plan_cancellation_feedback: null,
      },
    ],
  })
})

describe("deleting a duplicate while another subscription is live", () => {
  it("keeps the customer on PRO, pointing at the subscription that remains", async () => {
    // Robertino cancels the 11/12 duplicate. Stripe now holds the 04/12 one,
    // still active, and the deleted one as canceled.
    stripeHolds = [
      stripeSub("sub_old"),
      stripeSub("sub_new", { status: "canceled", created: DEC_11, periodEnd: JAN_11 }),
    ]

    const response = await POST(
      signedEvent(
        "evt_delete_dup",
        "customer.subscription.deleted",
        stripeSub("sub_new", { status: "canceled", created: DEC_11, periodEnd: JAN_11 })
      )
    )

    expect(response.status).toBe(200)
    expect(profile()).toMatchObject({
      plan: "pro",
      plan_status: "active",
      stripe_subscription_id: "sub_old",
      plan_current_period_end: new Date(JAN_04 * 1000).toISOString(),
    })
  })

  it("still ends the plan when the deleted subscription was the only one", async () => {
    stripeHolds = [stripeSub("sub_new", { status: "canceled", created: DEC_11 })]

    await POST(
      signedEvent(
        "evt_delete_last",
        "customer.subscription.deleted",
        stripeSub("sub_new", { status: "canceled", created: DEC_11 })
      )
    )

    expect(profile()).toMatchObject({
      plan: "pro",
      plan_status: "canceled",
      stripe_subscription_id: null,
    })
  })

  it("does not trust a list that has not caught up with the deletion", async () => {
    // The event says sub_new is gone; if the list still reports it active it
    // must not resurrect it.
    stripeHolds = [stripeSub("sub_new", { created: DEC_11 })]

    await POST(
      signedEvent(
        "evt_delete_lagging",
        "customer.subscription.deleted",
        stripeSub("sub_new", { status: "canceled", created: DEC_11 })
      )
    )

    expect(profile()).toMatchObject({ plan_status: "canceled" })
  })
})

describe("an event from a subscription that is not the current one", () => {
  it("cannot overwrite the current PRO+ with an older PRO", async () => {
    stripeHolds = [
      stripeSub("sub_pro", { created: DEC_04 }),
      stripeSub("sub_plus", { price: "price_plus_m", created: DEC_11, periodEnd: JAN_11 }),
    ]
    fake.tables.profiles[0] = {
      ...fake.tables.profiles[0],
      plan: "pro_plus",
      stripe_subscription_id: "sub_plus",
    }

    await POST(
      signedEvent(
        "evt_update_old_pro",
        "customer.subscription.updated",
        stripeSub("sub_pro", { created: DEC_04 })
      )
    )

    expect(profile()).toMatchObject({
      plan: "pro_plus",
      plan_status: "active",
      stripe_subscription_id: "sub_plus",
    })
  })

  it("cannot schedule the end of a plan the customer keeps paying through another subscription", async () => {
    // Cancelling the duplicate "at period end" sends an `updated` with
    // cancel_at set. That date belongs to the duplicate, not to the plan.
    stripeHolds = [
      stripeSub("sub_old"),
      stripeSub("sub_new", { created: DEC_11, periodEnd: JAN_11, cancelAt: JAN_11 }),
    ]

    await POST(
      signedEvent(
        "evt_update_cancel_dup",
        "customer.subscription.updated",
        stripeSub("sub_new", { created: DEC_11, periodEnd: JAN_11, cancelAt: JAN_11 })
      )
    )

    expect(profile()).toMatchObject({
      plan: "pro",
      plan_status: "active",
      stripe_subscription_id: "sub_old",
      plan_cancel_at: null,
    })
  })

  it("logs the duplicate under its own name, with ids and no personal data", async () => {
    stripeHolds = [
      stripeSub("sub_old"),
      stripeSub("sub_new", { created: DEC_11, periodEnd: JAN_11 }),
    ]

    await POST(
      signedEvent(
        "evt_created_dup",
        "customer.subscription.created",
        stripeSub("sub_new", { created: DEC_11, periodEnd: JAN_11 })
      )
    )

    const call = logWarn.mock.calls.find(
      ([name]) => name === "billing.duplicate_active_subscriptions"
    )
    expect(call).toBeDefined()
    expect(call?.[1]).toMatchObject({
      profileId: "profile-dup",
      customerId: "cus_dup",
      currentSubscriptionId: "sub_old",
    })
    expect(JSON.stringify(call?.[1])).not.toContain("dj@example.com")
  })

  it("stays idempotent: the same event twice is one write", async () => {
    stripeHolds = [stripeSub("sub_old")]
    const event = () =>
      signedEvent("evt_same", "customer.subscription.updated", stripeSub("sub_old"))

    await POST(event())
    const second = await POST(event())

    await expect(second.json()).resolves.toMatchObject({ duplicate: true })
    expect(fake.tables.billing_events).toHaveLength(1)
  })
})
