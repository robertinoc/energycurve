import { beforeEach, describe, expect, it, vi } from "vitest"

import { SALES_WALLS, salesWallHref } from "@/lib/product/sales-walls"

/**
 * The redirect behind every sales wall's button (docs/conversion-plan.md,
 * step 3.1). Two promises: it counts a real click once, with which wall and
 * which plan; and nothing about the count ever keeps someone off /pricing.
 */

const captured: Array<{ profileId: string; event: string; properties: Record<string, unknown> }> = []
const state = vi.hoisted(() => ({
  user: { id: "user_1", email: "dj@example.com", firstName: null, lastName: null } as object | null,
  suspended: false,
  billingFails: false,
  billing: { plan: "free", status: null, stripeCustomerId: null } as {
    plan: string
    status: string | null
    stripeCustomerId: string | null
  },
  stripeFails: false,
  portalCreates: [] as unknown[],
}))

vi.mock("@workos-inc/authkit-nextjs", () => ({ withAuth: async () => ({ user: state.user }) }))
vi.mock("@/lib/observability/logger", () => ({ logError: vi.fn(), logWarn: vi.fn(), logInfo: vi.fn() }))
vi.mock("@/lib/analytics/posthog-server", () => ({
  captureServerEvent: (profileId: string, event: string, properties: Record<string, unknown>) =>
    captured.push({ profileId, event, properties }),
}))
vi.mock("@/services/profile-service", () => ({
  syncProfileFromWorkOSUser: async () => ({
    id: "profile_1",
    suspended_at: state.suspended ? "2026-10-01T00:00:00Z" : null,
  }),
}))
vi.mock("@/services/billing-service", () => ({
  getProfileBilling: async () => {
    if (state.billingFails) throw new Error("billing down")
    return state.billing
  },
}))
vi.mock("@/services/rate-limit-service", () => ({
  consumeRateLimit: async () => ({ allowed: true, retryAfterMs: 0 }),
}))
vi.mock("@/lib/billing/config", () => ({
  getBillingConfig: () => ({
    stripe: {
      subscriptions: {
        list: async () => {
          if (state.stripeFails) throw new Error("stripe down")
          return {
            data: [
              {
                id: "sub_pro",
                status: "active",
                created: 1_796_000_000,
                items: { data: [{ id: "si_pro", price: { id: "price_pro_y" } }] },
              },
            ],
            has_more: false,
          }
        },
      },
      billingPortal: {
        sessions: {
          create: async (params: unknown) => {
            state.portalCreates.push(params)
            return { url: "https://billing.stripe.test/confirm" }
          },
        },
      },
    },
    webhookSecret: "whsec_x",
    prices: {
      price_pro_m: { plan: "pro", interval: "monthly" },
      price_pro_y: { plan: "pro", interval: "yearly" },
      price_plus_m: { plan: "pro_plus", interval: "monthly" },
      price_plus_y: { plan: "pro_plus", interval: "yearly" },
    },
    portalConfigurationId: "bpc_1",
  }),
}))

async function click(query: string) {
  const { GET } = await import("@/app/api/sales-wall/route")

  return GET(new Request(`https://energycurve.app/api/sales-wall?${query}`))
}

beforeEach(() => {
  captured.length = 0
  state.user = { id: "user_1", email: "dj@example.com", firstName: null, lastName: null }
  state.suspended = false
  state.billingFails = false
  state.billing = { plan: "free", status: null, stripeCustomerId: null }
  state.stripeFails = false
  state.portalCreates = []
})

describe("the sales wall redirect", () => {
  it("counts the click with the wall and the plan, then lands on /pricing", async () => {
    const response = await click("wall=playlist_limit&locale=en")

    expect(response.status).toBe(303)
    expect(response.headers.get("location")).toBe("https://energycurve.app/pricing")
    expect(captured).toEqual([
      {
        profileId: "profile_1",
        event: "sales_wall_clicked",
        properties: { wall: "playlist_limit", plan: "free", locale: "en" },
      },
    ])
  })

  it("keeps the Spanish reader in Spanish", async () => {
    const response = await click("wall=ai_ordering_limit&locale=es")

    expect(response.headers.get("location")).toBe("https://energycurve.app/es/pricing")
    expect(captured[0].properties.locale).toBe("es")
  })

  it("counts nothing for a wall that doesn't exist, and still redirects", async () => {
    const response = await click("wall=made_up&locale=en")

    expect(response.status).toBe(303)
    expect(captured).toEqual([])
  })

  it("counts nothing without a session or for a suspended account", async () => {
    state.user = null
    await click("wall=playlist_limit")
    state.user = { id: "user_1", email: "dj@example.com", firstName: null, lastName: null }
    state.suspended = true
    await click("wall=playlist_limit")

    expect(captured).toEqual([])
  })

  it("never keeps anyone off /pricing when the count fails", async () => {
    state.billingFails = true

    const response = await click("wall=score_improved&locale=en")

    expect(response.status).toBe(303)
    expect(response.headers.get("location")).toBe("https://energycurve.app/pricing")
    expect(captured).toEqual([])
  })

  it("is what every wall's button points at", () => {
    for (const wall of SALES_WALLS) {
      expect(salesWallHref(wall, "es")).toBe(`/api/sales-wall?wall=${wall}&locale=es`)
    }
  })
})

/**
 * The PRO account's AI-ordering wall: one click to the upgrade. Stripe's page
 * shows the price and asks to confirm; nothing is charged by the redirect.
 */
describe("the wall's upgrade button for someone who already pays", () => {
  it("lands a PRO on Stripe's confirmation of PRO+, keeping their yearly interval", async () => {
    state.billing = { plan: "pro", status: "active", stripeCustomerId: "cus_1" }

    const response = await click("wall=ai_ordering_limit&locale=es&upgrade=pro_plus")

    expect(response.status).toBe(303)
    expect(response.headers.get("location")).toBe("https://billing.stripe.test/confirm")
    expect(state.portalCreates).toHaveLength(1)
    expect(state.portalCreates[0]).toMatchObject({
      customer: "cus_1",
      configuration: "bpc_1",
      flow_data: {
        type: "subscription_update_confirm",
        subscription_update_confirm: {
          subscription: "sub_pro",
          items: [{ id: "si_pro", price: "price_plus_y" }],
        },
      },
    })
    // The click is still counted, exactly as before.
    expect(captured).toEqual([
      {
        profileId: "profile_1",
        event: "sales_wall_clicked",
        properties: { wall: "ai_ordering_limit", plan: "pro", locale: "es" },
      },
    ])
  })

  it("sends FREE to /pricing: there is no subscription to change, only one to buy", async () => {
    const response = await click("wall=ai_ordering_limit&locale=en&upgrade=pro_plus")

    expect(response.headers.get("location")).toBe("https://energycurve.app/pricing")
    expect(state.portalCreates).toEqual([])
  })

  it("sends a lapsed PRO to /pricing too", async () => {
    state.billing = { plan: "pro", status: "canceled", stripeCustomerId: "cus_1" }

    const response = await click("wall=ai_ordering_limit&locale=en&upgrade=pro_plus")

    expect(response.headers.get("location")).toBe("https://energycurve.app/pricing")
    expect(state.portalCreates).toEqual([])
  })

  it("never downgrades from a wall", async () => {
    state.billing = { plan: "pro_plus", status: "active", stripeCustomerId: "cus_1" }

    const response = await click("wall=ai_ordering_limit&locale=en&upgrade=pro")

    expect(response.headers.get("location")).toBe("https://energycurve.app/pricing")
    expect(state.portalCreates).toEqual([])
  })

  it("needs a Stripe customer, else /pricing", async () => {
    state.billing = { plan: "pro", status: "active", stripeCustomerId: null }

    const response = await click("wall=ai_ordering_limit&locale=en&upgrade=pro_plus")

    expect(response.headers.get("location")).toBe("https://energycurve.app/pricing")
  })

  it("falls back to /pricing when Stripe can't be reached", async () => {
    state.billing = { plan: "pro", status: "active", stripeCustomerId: "cus_1" }
    state.stripeFails = true

    const response = await click("wall=ai_ordering_limit&locale=es&upgrade=pro_plus")

    expect(response.status).toBe(303)
    expect(response.headers.get("location")).toBe("https://energycurve.app/es/pricing")
    expect(captured).toHaveLength(1)
  })

  it("is what the PRO wall points at, and only that wall", () => {
    expect(salesWallHref("ai_ordering_limit", "es", "pro_plus")).toBe(
      "/api/sales-wall?wall=ai_ordering_limit&locale=es&upgrade=pro_plus"
    )
  })
})
