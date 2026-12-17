import { beforeEach, describe, expect, it, vi } from "vitest"

/**
 * Checkout and the customer portal. Both are session-gated and both answer 503
 * rather than crashing when billing is unconfigured, which is what lets a
 * deployment without Stripe keys run the rest of the product.
 *
 * The property worth pinning hardest: **the client never names a price.** It
 * sends a plan and an interval; the route resolves the Stripe price id from the
 * server's own environment. A route that accepted a price id would let anyone
 * check out at any price in the account — including StageLink's, since the
 * Stripe account is shared.
 */

let billingConfigured = true
let sessionUser: { id: string; email: string } | null = null

// Typed with their parameter so `mock.calls[0][0]` is the payload we sent to
// Stripe rather than an empty tuple — the assertions below read it.
const createSession = vi.fn<(params: unknown) => Promise<{ id: string; url: string }>>(
  async () => ({ id: "cs_1", url: "https://checkout.stripe.test/1" })
)
const listSubscriptions = vi.fn<(params: unknown) => Promise<{ data: unknown[]; has_more: boolean }>>(
  async () => ({ data: [], has_more: false })
)
let profileBilling: { plan: string; status: string | null; stripeCustomerId: string | null } = {
  plan: "free",
  status: null,
  stripeCustomerId: null,
}
const createPortalSession = vi.fn<(params: unknown) => Promise<{ url: string }>>(
  async () => ({ url: "https://portal.stripe.test/1" })
)

vi.mock("@workos-inc/authkit-nextjs", () => ({
  withAuth: async () => ({ user: sessionUser }),
}))
const PRICES: Record<string, string> = {
  "pro:monthly": "price_pro_m",
  "pro:yearly": "price_pro_y",
  "pro_plus:monthly": "price_plus_m",
  "pro_plus:yearly": "price_plus_y",
}

vi.mock("@/lib/billing/config", () => ({
  // The real resolver, reduced to its contract: plan + interval in, price id
  // out. Nothing the client sends reaches it.
  priceIdFor: (plan: string, interval: string) => PRICES[`${plan}:${interval}`] ?? null,
  isBillingConfigured: () => billingConfigured,
  getBillingConfig: () =>
    billingConfigured
      ? {
          stripe: {
            checkout: { sessions: { create: createSession } },
            subscriptions: { list: listSubscriptions },
            billingPortal: { sessions: { create: createPortalSession } },
          },
          webhookSecret: "whsec_x",
          prices: {
            price_pro_m: { plan: "pro", interval: "monthly" },
            price_pro_y: { plan: "pro", interval: "yearly" },
            price_plus_m: { plan: "pro_plus", interval: "monthly" },
            price_plus_y: { plan: "pro_plus", interval: "yearly" },
          },
          portalConfigurationId: "bpc_1",
        }
      : null,
}))
vi.mock("@/services/profile-service", () => ({
  syncProfileFromWorkOSUser: async () => ({ id: "profile-1", email: "dj@example.com" }),
}))
vi.mock("@/services/billing-service", () => ({
  getProfileBilling: async () => profileBilling,
  attachStripeCustomer: vi.fn(async () => undefined),
}))
vi.mock("@/lib/observability/logger", () => ({
  logError: vi.fn(),
  logInfo: vi.fn(),
  logWarn: vi.fn(),
}))
vi.mock("@/lib/analytics/posthog-server", () => ({ captureServerEvent: vi.fn() }))

const checkout = await import("@/app/api/billing/checkout/route")
const portal = await import("@/app/api/billing/portal/route")
const status = await import("@/app/api/billing/status/route")

function post(route: { POST: (r: Request) => Promise<Response> }, body: unknown) {
  return route.POST(
    new Request("https://energycurve.app/api/billing/x", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    })
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  billingConfigured = true
  profileBilling = { plan: "free", status: null, stripeCustomerId: null }
  listSubscriptions.mockImplementation(async () => ({ data: [], has_more: false }))
  // A distinct id per test keeps the module-level rate-limit buckets, which
  // have no reset, from leaking between them.
  sessionUser = { id: `user-${Math.random().toString(36).slice(2)}`, email: "dj@example.com" }
})

describe("when billing is not configured", () => {
  it("checkout answers 503 instead of throwing", async () => {
    billingConfigured = false

    expect((await post(checkout, { plan: "pro", interval: "monthly" })).status).toBe(503)
  })

  it("the portal answers 503 too", async () => {
    billingConfigured = false

    expect((await post(portal, {})).status).toBe(503)
  })

  it("neither reaches Stripe", async () => {
    billingConfigured = false

    await post(checkout, { plan: "pro", interval: "monthly" })
    await post(portal, {})

    expect(createSession).not.toHaveBeenCalled()
    expect(createPortalSession).not.toHaveBeenCalled()
  })
})

describe("the session gate", () => {
  it("checkout answers 401 with no session", async () => {
    sessionUser = null

    expect((await post(checkout, { plan: "pro", interval: "monthly" })).status).toBe(401)
    expect(createSession).not.toHaveBeenCalled()
  })

  it("the portal answers 401 with no session", async () => {
    sessionUser = null

    expect((await post(portal, {})).status).toBe(401)
    expect(createPortalSession).not.toHaveBeenCalled()
  })
})

describe("what checkout will and will not sell", () => {
  it("refuses the free plan", async () => {
    const response = await post(checkout, { plan: "free", interval: "monthly" })

    expect(response.status).toBe(400)
    expect(createSession).not.toHaveBeenCalled()
  })

  it("refuses a plan name it does not know", async () => {
    const response = await post(checkout, { plan: "enterprise", interval: "monthly" })

    expect(response.status).toBe(400)
    expect(createSession).not.toHaveBeenCalled()
  })

  it("refuses a body that is not JSON", async () => {
    const response = await checkout.POST(
      new Request("https://energycurve.app/api/billing/checkout", {
        method: "POST",
        body: "{",
      })
    )

    expect(response.status).toBe(400)
    expect(createSession).not.toHaveBeenCalled()
  })

  it("resolves the price id server-side and ignores one sent by the client", async () => {
    // The attack this forecloses: the Stripe account is shared with StageLink,
    // so a route that trusted a client-supplied price could be pointed at any
    // price in either product — including a $0 one.
    await post(checkout, {
      plan: "pro",
      interval: "monthly",
      price: "price_attacker_chosen",
      priceId: "price_attacker_chosen",
      amount: 0,
    })

    expect(createSession).toHaveBeenCalledOnce()

    const sent = JSON.stringify(createSession.mock.calls[0]?.[0] ?? {})
    expect(sent).toContain("price_pro_m")
    expect(sent).not.toContain("price_attacker_chosen")
  })

  it("stamps the profile id so the webhook can attribute the payment", async () => {
    await post(checkout, { plan: "pro_plus", interval: "yearly" })

    const sent = JSON.stringify(createSession.mock.calls[0]?.[0] ?? {})
    expect(sent).toContain("profile-1")
    expect(sent).toContain("price_plus_y")
  })
})

/**
 * The incident of 13/12/2026: a PRO customer paid PRO again believing it added
 * three AI orderings, and ended up with two live subscriptions. Checkout must
 * refuse on the server — hiding the button is presentation, a stale tab or a
 * replayed request has to meet the same wall.
 */
describe("a customer who already has a live subscription", () => {
  function liveSub(price: string, status = "active") {
    return {
      id: `sub_${price}`,
      status,
      created: 1_796_000_000,
      items: { data: [{ price: { id: price }, current_period_end: 1_798_000_000 }] },
    }
  }

  it("cannot open a second checkout for the plan they already have", async () => {
    profileBilling = { plan: "pro", status: "active", stripeCustomerId: "cus_1" }
    listSubscriptions.mockImplementation(async () => ({
      data: [liveSub("price_pro_m")],
      has_more: false,
    }))

    const response = await post(checkout, { plan: "pro", interval: "monthly" })

    expect(response.status).toBe(409)
    await expect(response.json()).resolves.toMatchObject({
      code: "already_subscribed",
      currentPlan: "pro",
    })
    expect(createSession).not.toHaveBeenCalled()
  })

  it("cannot buy the same plan again on the other interval either", async () => {
    profileBilling = { plan: "pro", status: "active", stripeCustomerId: "cus_1" }

    const response = await post(checkout, { plan: "pro", interval: "yearly" })

    expect(response.status).toBe(409)
    expect(createSession).not.toHaveBeenCalled()
  })

  it("is refused during the past_due grace window too", async () => {
    profileBilling = { plan: "pro", status: "past_due", stripeCustomerId: "cus_1" }

    expect((await post(checkout, { plan: "pro", interval: "monthly" })).status).toBe(409)
    expect(createSession).not.toHaveBeenCalled()
  })

  it("is refused even when the profile has not caught up with Stripe yet", async () => {
    // The webhook for the first purchase has not landed (or failed), so the
    // profile still reads FREE — but Stripe already holds a live subscription.
    profileBilling = { plan: "free", status: null, stripeCustomerId: "cus_1" }
    listSubscriptions.mockImplementation(async () => ({
      data: [liveSub("price_pro_m")],
      has_more: false,
    }))

    expect((await post(checkout, { plan: "pro", interval: "monthly" })).status).toBe(409)
    expect(createSession).not.toHaveBeenCalled()
  })

  it("is sent to the plan-change path, not a new subscription, for PRO+", async () => {
    profileBilling = { plan: "pro", status: "active", stripeCustomerId: "cus_1" }

    const response = await post(checkout, { plan: "pro_plus", interval: "monthly" })

    expect(response.status).toBe(409)
    await expect(response.json()).resolves.toMatchObject({
      code: "change_plan_in_portal",
      currentPlan: "pro",
    })
    expect(createSession).not.toHaveBeenCalled()
  })

  it("does not reach Stripe's checkout when Stripe cannot say what the customer holds", async () => {
    // Fail closed: a duplicate charge is worse than a retry.
    profileBilling = { plan: "free", status: null, stripeCustomerId: "cus_1" }
    listSubscriptions.mockImplementation(async () => {
      throw new Error("stripe down")
    })

    expect((await post(checkout, { plan: "pro", interval: "monthly" })).status).toBe(502)
    expect(createSession).not.toHaveBeenCalled()
  })

  it("can still buy after the old subscription has ended", async () => {
    profileBilling = { plan: "pro", status: "canceled", stripeCustomerId: "cus_1" }
    listSubscriptions.mockImplementation(async () => ({
      data: [liveSub("price_pro_m", "canceled")],
      has_more: false,
    }))

    expect((await post(checkout, { plan: "pro", interval: "monthly" })).status).toBe(200)
    expect(createSession).toHaveBeenCalledOnce()
  })
})

describe("the plan the pricing page is told about", () => {
  async function read() {
    return (await status.GET()).json()
  }

  it("says nothing about a visitor without a session", async () => {
    sessionUser = null
    await expect(read()).resolves.toEqual({ signedIn: false })
  })

  it("reports the plan in force, grace window included", async () => {
    profileBilling = { plan: "pro", status: "active", stripeCustomerId: "cus_1" }
    await expect(read()).resolves.toEqual({ signedIn: true, plan: "pro" })

    profileBilling = { plan: "pro", status: "past_due", stripeCustomerId: "cus_1" }
    await expect(read()).resolves.toEqual({ signedIn: true, plan: "pro" })
  })

  it("reads an ended subscription as FREE, so PRO can be bought again", async () => {
    profileBilling = { plan: "pro", status: "canceled", stripeCustomerId: "cus_1" }
    await expect(read()).resolves.toEqual({ signedIn: true, plan: "free" })
  })
})

/**
 * PRO → PRO+ from the app: the portal opens on Stripe's confirmation of the
 * change to the existing subscription. Still no price from the client — it
 * names a plan, the route finds the price.
 */
describe("the portal opened for a plan change", () => {
  const proSub = {
    id: "sub_pro",
    status: "active",
    created: 1_796_000_000,
    items: {
      data: [{ id: "si_pro", price: { id: "price_pro_m" }, current_period_end: 1_798_000_000 }],
    },
  }

  beforeEach(() => {
    profileBilling = { plan: "pro", status: "active", stripeCustomerId: "cus_1" }
    listSubscriptions.mockImplementation(async () => ({ data: [proSub], has_more: false }))
  })

  it("goes straight to confirming PRO+ on the subscription they have", async () => {
    const response = await post(portal, { plan: "pro_plus", interval: "monthly" })

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({ flow: "update_confirm" })
    expect(createPortalSession).toHaveBeenCalledOnce()
    expect(createPortalSession.mock.calls[0][0]).toMatchObject({
      customer: "cus_1",
      configuration: "bpc_1",
      flow_data: {
        type: "subscription_update_confirm",
        subscription_update_confirm: {
          subscription: "sub_pro",
          items: [{ id: "si_pro", price: "price_plus_m" }],
        },
      },
    })
    expect(createSession).not.toHaveBeenCalled()
  })

  it("ignores a price id smuggled into the body", async () => {
    await post(portal, { plan: "pro_plus", interval: "monthly", price: "price_stagelink" })

    expect(JSON.stringify(createPortalSession.mock.calls[0][0])).not.toContain("price_stagelink")
  })

  it("is the plain portal without a body, as 'Manage subscription' always was", async () => {
    const response = await portal.POST(
      new Request("https://energycurve.app/api/billing/portal", { method: "POST" })
    )

    expect(response.status).toBe(200)
    expect(createPortalSession.mock.calls[0][0]).not.toHaveProperty("flow_data")
    expect(listSubscriptions).not.toHaveBeenCalled()
  })

  it("still needs a Stripe customer", async () => {
    profileBilling = { plan: "pro", status: "active", stripeCustomerId: null }

    expect((await post(portal, { plan: "pro_plus", interval: "monthly" })).status).toBe(404)
    expect(createPortalSession).not.toHaveBeenCalled()
  })
})
