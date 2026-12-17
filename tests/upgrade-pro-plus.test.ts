import { beforeEach, describe, expect, it, vi } from "vitest"
import Stripe from "stripe"

import { resolvePlanChange } from "@/lib/billing/plan-change"

import { createFakeSupabase, type FakeSupabase } from "./helpers/supabase-fake"

/**
 * A PRO customer moves to PRO+ without anyone touching Stripe by hand.
 *
 * The path: the PRO account's AI-ordering wall (or the PRO+ card on /pricing)
 * → Stripe's Customer Portal, opened straight on the confirmation of the change
 * to the subscription they already have → Stripe swaps the item's price in
 * place and sends `customer.subscription.updated` → the webhook writes
 * `pro_plus`. Never a second checkout: that is how the 13/12/2026 customer
 * ended up with two subscriptions.
 *
 * Stripe is faked here. The shapes come from a run against Stripe's **test
 * mode** on 16/12/2026 (PR body): the confirm flow accepted these parameters,
 * the update kept the subscription and item ids, and an immediate list already
 * showed the new price.
 */

const PRICES = {
  price_pro_m: { plan: "pro" as const, interval: "monthly" as const },
  price_pro_y: { plan: "pro" as const, interval: "yearly" as const },
  price_plus_m: { plan: "pro_plus" as const, interval: "monthly" as const },
  price_plus_y: { plan: "pro_plus" as const, interval: "yearly" as const },
}

const DEC_04 = Date.UTC(2026, 11, 4) / 1000
const DEC_11 = Date.UTC(2026, 11, 11) / 1000
const JAN_04 = Date.UTC(2027, 0, 4) / 1000

/** A Stripe subscription object, in the shape the API sends it. */
function stripeSub(
  id: string,
  {
    status = "active",
    price = "price_pro_m",
    created = DEC_04,
    periodEnd = JAN_04,
    items = undefined as { id: string; price: string }[] | undefined,
  } = {}
) {
  return {
    id,
    object: "subscription",
    customer: "cus_up",
    status,
    created,
    cancel_at: null,
    metadata: { profile_id: "profile-up" },
    items: {
      data: (items ?? [{ id: `si_${id}`, price }]).map((item) => ({
        id: item.id,
        price: { id: item.price },
        current_period_end: periodEnd,
      })),
    },
  }
}

// ---------------------------------------------------------------------------
// Which item, which price.

describe("resolving the plan change", () => {
  it("swaps the price of the item on the subscription they already have", () => {
    const resolution = resolvePlanChange([stripeSub("sub_pro")], PRICES, "pro_plus")

    expect(resolution).toEqual({
      kind: "ready",
      target: {
        subscriptionId: "sub_pro",
        itemId: "si_sub_pro",
        fromPriceId: "price_pro_m",
        priceId: "price_plus_m",
        fromPlan: "pro",
        toPlan: "pro_plus",
        interval: "monthly",
      },
    })
  })

  it("keeps a yearly PRO yearly when nobody picked an interval (the wall)", () => {
    const resolution = resolvePlanChange(
      [stripeSub("sub_pro_y", { price: "price_pro_y" })],
      PRICES,
      "pro_plus"
    )

    expect(resolution.kind === "ready" && resolution.target.priceId).toBe("price_plus_y")
  })

  it("honours the interval picked on the pricing page", () => {
    const resolution = resolvePlanChange([stripeSub("sub_pro")], PRICES, "pro_plus", "yearly")

    expect(resolution.kind === "ready" && resolution.target.priceId).toBe("price_plus_y")
  })

  it("changes the current subscription when a duplicate is still live", () => {
    // The runbook case: two PROs. The current one is the oldest, the same one
    // the webhook shows on the profile; the duplicate is left for a person.
    const resolution = resolvePlanChange(
      [stripeSub("sub_new", { created: DEC_11 }), stripeSub("sub_old", { created: DEC_04 })],
      PRICES,
      "pro_plus"
    )

    expect(resolution.kind === "ready" && resolution.target.subscriptionId).toBe("sub_old")
  })

  it("has nothing to change without a live EnergyCurve subscription", () => {
    expect(resolvePlanChange([], PRICES, "pro_plus")).toEqual({
      kind: "unavailable",
      reason: "no_live_subscription",
    })
    expect(
      resolvePlanChange([stripeSub("sub_dead", { status: "canceled" })], PRICES, "pro_plus")
    ).toMatchObject({ reason: "no_live_subscription" })
    // The Stripe account is shared with StageLink: their prices are not ours.
    expect(
      resolvePlanChange([stripeSub("sub_sl", { price: "price_stagelink" })], PRICES, "pro_plus")
    ).toMatchObject({ reason: "no_live_subscription" })
  })

  it("refuses to guess on a subscription with more than one item", () => {
    const resolution = resolvePlanChange(
      [
        stripeSub("sub_multi", {
          items: [
            { id: "si_a", price: "price_pro_m" },
            { id: "si_b", price: "price_addon" },
          ],
        }),
      ],
      PRICES,
      "pro_plus"
    )

    expect(resolution).toMatchObject({ kind: "unavailable", reason: "multiple_items" })
  })

  it("has nothing to do when they already have that price", () => {
    expect(
      resolvePlanChange([stripeSub("sub_plus", { price: "price_plus_m" })], PRICES, "pro_plus")
    ).toMatchObject({ reason: "same_price" })
  })

  it("says so when the target price is not configured here", () => {
    const { price_plus_y: _unused, ...withoutYearlyPlus } = PRICES
    void _unused

    expect(
      resolvePlanChange(
        [stripeSub("sub_pro_y", { price: "price_pro_y" })],
        withoutYearlyPlus,
        "pro_plus"
      )
    ).toMatchObject({ reason: "price_not_configured" })
  })
})

// ---------------------------------------------------------------------------
// The portal session.

vi.mock("@/lib/observability/logger", () => ({
  logError: vi.fn(),
  logInfo: vi.fn(),
  logWarn: vi.fn(),
}))

const { createPlanChangePortalSession } = await import("@/lib/billing/plan-change-portal")

function fakePortalStripe(holds: unknown[], rejectFlow = false) {
  const create = vi.fn(async (params: Stripe.BillingPortal.SessionCreateParams) => {
    if (params.flow_data && rejectFlow) {
      throw new Error("The price is not in the configuration's products")
    }
    return {
      url: params.flow_data
        ? "https://billing.stripe.test/confirm"
        : "https://billing.stripe.test/home",
    }
  })

  return {
    create,
    stripe: {
      subscriptions: { list: vi.fn(async () => ({ data: holds, has_more: false })) },
      billingPortal: { sessions: { create } },
    },
  }
}

describe("opening the portal on the change", () => {
  const common = {
    customerId: "cus_up",
    prices: PRICES,
    configurationId: "bpc_energycurve",
    returnUrl: "https://energycurve.app/dashboard",
    toPlan: "pro_plus" as const,
  }

  it("opens Stripe's confirmation for the existing subscription, never a checkout", async () => {
    const fake = fakePortalStripe([stripeSub("sub_pro")])

    const session = await createPlanChangePortalSession({ ...common, stripe: fake.stripe })

    expect(session).toEqual({ url: "https://billing.stripe.test/confirm", flow: "update_confirm" })
    expect(fake.create).toHaveBeenCalledTimes(1)
    expect(fake.create.mock.calls[0][0]).toEqual({
      customer: "cus_up",
      return_url: "https://energycurve.app/dashboard",
      // Pinned: the account's default portal belongs to nobody in particular.
      configuration: "bpc_energycurve",
      flow_data: {
        type: "subscription_update_confirm",
        subscription_update_confirm: {
          subscription: "sub_pro",
          items: [{ id: "si_sub_pro", price: "price_plus_m", quantity: 1 }],
        },
        after_completion: { type: "hosted_confirmation" },
      },
    })
  })

  it("does not choose a proration policy of its own", async () => {
    // The portal configuration owns it (create_prorations, set by
    // scripts/create-portal-config.mjs). A second policy here would be a
    // pricing decision made in a code path.
    const fake = fakePortalStripe([stripeSub("sub_pro")])

    await createPlanChangePortalSession({ ...common, stripe: fake.stripe })

    expect(JSON.stringify(fake.create.mock.calls[0][0])).not.toContain("proration")
  })

  it("falls back to the plain portal when Stripe refuses the flow", async () => {
    const fake = fakePortalStripe([stripeSub("sub_pro")], true)

    const session = await createPlanChangePortalSession({ ...common, stripe: fake.stripe })

    expect(session).toEqual({ url: "https://billing.stripe.test/home", flow: "portal_home" })
    expect(fake.create.mock.calls[1][0]).toEqual({
      customer: "cus_up",
      return_url: "https://energycurve.app/dashboard",
      configuration: "bpc_energycurve",
    })
  })

  it("falls back to the plain portal when there is nothing to change", async () => {
    const fake = fakePortalStripe([])

    const session = await createPlanChangePortalSession({ ...common, stripe: fake.stripe })

    expect(session.flow).toBe("portal_home")
    expect(fake.create).toHaveBeenCalledTimes(1)
    expect(fake.create.mock.calls[0][0]).not.toHaveProperty("flow_data")
  })
})

// ---------------------------------------------------------------------------
// The webhook after the customer presses Confirm.

const WEBHOOK_SECRET = "whsec_test_upgrade"
const stripe = new Stripe("sk_test_not_a_real_key")

let fake: FakeSupabase
let stripeHolds: Record<string, unknown>[] = []
const sendPurchaseConfirmation = vi.fn<(...args: unknown[]) => Promise<undefined>>(async () => undefined)
const captureServerEvent = vi.fn()

vi.mock("@/lib/supabase/server", () => ({
  getSupabaseAdminClient: () => fake,
}))
vi.mock("@/lib/analytics/posthog-server", () => ({
  captureServerEvent: (...args: unknown[]) => captureServerEvent(...args),
}))
vi.mock("@/services/purchase-email-service", () => ({
  sendPurchaseConfirmation: (...args: unknown[]) => sendPurchaseConfirmation(...args),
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
  return fake.tables.profiles.find((row) => row.id === "profile-up") ?? {}
}

beforeEach(() => {
  sendPurchaseConfirmation.mockClear()
  captureServerEvent.mockClear()
  stripeHolds = []
  vi.spyOn(stripe.subscriptions, "list").mockImplementation((async () => ({
    object: "list",
    data: stripeHolds,
    has_more: false,
  })) as unknown as typeof stripe.subscriptions.list)

  fake = createFakeSupabase({
    billing_events: [],
    profiles: [
      {
        id: "profile-up",
        email: "dj@example.com",
        plan: "pro",
        plan_status: "active",
        plan_current_period_end: new Date(JAN_04 * 1000).toISOString(),
        stripe_customer_id: "cus_up",
        stripe_subscription_id: "sub_pro",
        plan_cancel_at: null,
        plan_cancellation_feedback: null,
      },
    ],
  })
})

describe("the webhook after an in-place upgrade", () => {
  it("leaves the profile on pro_plus, same subscription, still active", async () => {
    const upgraded = stripeSub("sub_pro", { price: "price_plus_m" })
    stripeHolds = [upgraded]

    const response = await POST(
      signedEvent("evt_upgrade", "customer.subscription.updated", upgraded)
    )

    expect(response.status).toBe(200)
    expect(profile()).toMatchObject({
      plan: "pro_plus",
      plan_status: "active",
      stripe_subscription_id: "sub_pro",
      plan_current_period_end: new Date(JAN_04 * 1000).toISOString(),
      plan_cancel_at: null,
    })
  })

  it("counts it as an upgrade and sends the upgrade confirmation", async () => {
    const upgraded = stripeSub("sub_pro", { price: "price_plus_m" })
    stripeHolds = [upgraded]

    await POST(signedEvent("evt_upgrade_mail", "customer.subscription.updated", upgraded))

    expect(captureServerEvent).toHaveBeenCalledWith(
      "profile-up",
      "plan_upgraded",
      expect.objectContaining({ plan: "pro_plus", previousPlan: "pro" })
    )
    expect(sendPurchaseConfirmation).toHaveBeenCalledWith("profile-up", "pro_plus", true)
  })

  it("finds the profile by customer when the subscription carries no profile_id", async () => {
    // A subscription created by hand in the dashboard (the runbook) has no
    // metadata; the customer link written at checkout is enough.
    const upgraded = { ...stripeSub("sub_pro", { price: "price_plus_m" }), metadata: {} }
    stripeHolds = [upgraded]

    await POST(signedEvent("evt_upgrade_nometa", "customer.subscription.updated", upgraded))

    expect(profile()).toMatchObject({ plan: "pro_plus", stripe_subscription_id: "sub_pro" })
  })

  it("does not take PRO+ away when the old PRO's duplicate is cancelled afterwards", async () => {
    // The runbook's other ending: the original moved to PRO+, the duplicate
    // PRO cancelled without refund. The deletion must leave PRO+ standing.
    fake.tables.profiles[0] = { ...fake.tables.profiles[0], plan: "pro_plus" }
    stripeHolds = [
      stripeSub("sub_pro", { price: "price_plus_m" }),
      stripeSub("sub_dup", { status: "canceled", created: DEC_11 }),
    ]

    await POST(
      signedEvent(
        "evt_delete_dup_after_upgrade",
        "customer.subscription.deleted",
        stripeSub("sub_dup", { status: "canceled", created: DEC_11 })
      )
    )

    expect(profile()).toMatchObject({
      plan: "pro_plus",
      plan_status: "active",
      stripe_subscription_id: "sub_pro",
    })
  })
})
