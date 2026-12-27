import { afterEach, describe, expect, it, vi } from "vitest"

import {
  buildOpportunities,
  minSampleForZero,
} from "@/lib/backstage/opportunities"
import {
  buildRevenueReport,
  hasEverPaid,
  hasStoppedPaying,
  type RevenueData,
  type SubscriptionPriceFact,
} from "@/lib/backstage/revenue"
import { computeUserKpis, type BackstageUserRow } from "@/lib/backstage/users"
import {
  buildWallFunnel,
  wallsBefore,
  type WallEventRow,
} from "@/lib/backstage/wall-funnel"

const NOW = new Date("2026-12-26T12:00:00Z")

let serial = 0

function user(overrides: Partial<BackstageUserRow> = {}): BackstageUserRow {
  serial += 1

  return {
    id: `u${serial}`,
    email: `dj${serial}@example.com`,
    name: null,
    createdAt: "2026-09-01T00:00:00Z",
    lastSeenAt: "2026-12-20T00:00:00Z",
    lastSeenObserved: true,
    suspendedAt: null,
    plan: "free",
    countryCode: null,
    utmSource: null,
    referrerDomain: null,
    playlistCount: 1,
    analysisCount: 1,
    analysisCount30d: 0,
    analysisCount90d: 0,
    lastAnalysisAt: null,
    firstAnalysisAt: "2026-09-02T00:00:00Z",
    firstTouchSource: null,
    firstTouchMedium: null,
    firstTouchLanding: null,
    paidAt: null,
    ...overrides,
  }
}

function data(overrides: Partial<RevenueData> = {}): RevenueData {
  return {
    billing: [],
    endings: [],
    priceFacts: [],
    checkouts: [],
    orphanCheckouts: 0,
    ...overrides,
  }
}

function billing(id: string, extra: Partial<RevenueData["billing"][number]> = {}) {
  return {
    id,
    plan_status: "active",
    plan_current_period_end: "2027-01-10T00:00:00Z",
    plan_cancel_at: null,
    plan_cancellation_feedback: null,
    stripe_subscription_id: `sub_${id}`,
    ...extra,
  }
}

function price(
  id: string,
  interval: "month" | "year",
  unitAmount: number,
  extra: Partial<SubscriptionPriceFact> = {}
): SubscriptionPriceFact {
  return {
    subscriptionId: `sub_${id}`,
    processedAt: "2026-12-01T00:00:00Z",
    discounted: false,
    lines: [{ interval, intervalCount: 1, unitAmount, currency: "usd", quantity: 1 }],
    ...extra,
  }
}

const PAID = "2026-11-10T00:00:00Z"

describe("who pays and who stopped", () => {
  it("tells ever-paid from paying, and leaves courtesy out", () => {
    const paying = user({ plan: "pro", paidAt: PAID })
    const stopped = user({ paidAt: PAID })
    const courtesy = user({ plan: "courtesy", paidAt: PAID })

    expect([paying, stopped, courtesy].map(hasEverPaid)).toEqual([true, true, false])
    expect([paying, stopped, courtesy].map(hasStoppedPaying)).toEqual([false, true, false])
  })

  it("shows a scheduled cancellation instead of a renewal", () => {
    const account = user({ plan: "pro", paidAt: PAID })
    const report = buildRevenueReport(
      [account],
      data({ billing: [billing(account.id, { plan_cancel_at: "2027-01-10T00:00:00Z" })] })
    )

    expect(report.paying[0]).toMatchObject({
      cancelAt: "2027-01-10T00:00:00Z",
      nextRenewalAt: null,
    })
  })

  it("flags a deletion that happened after the first checkout", () => {
    const account = user({ plan: "pro", paidAt: PAID })
    const report = buildRevenueReport(
      [account],
      data({ endings: [{ profile_id: account.id, processed_at: "2026-12-01T00:00:00Z" }] })
    )

    expect(report.paying[0]?.endedSinceFirstCheckout).toBe(true)
  })

  it("lists when a stopped account ended and why, or says neither is known", () => {
    const told = user({ paidAt: PAID })
    const silent = user({ paidAt: PAID })
    const report = buildRevenueReport(
      [told, silent],
      data({
        billing: [
          billing(told.id, { plan_status: "canceled", plan_cancellation_feedback: "too_expensive" }),
          billing(silent.id, { plan_status: "unpaid" }),
        ],
        endings: [{ profile_id: told.id, processed_at: "2026-12-12T00:00:00Z" }],
      })
    )

    expect(report.stopped).toEqual([
      expect.objectContaining({ id: told.id, endedAt: "2026-12-12T00:00:00Z", reason: "too_expensive" }),
      expect.objectContaining({ id: silent.id, endedAt: null, reason: null, status: "unpaid" }),
    ])
  })
})

describe("monthly estimate", () => {
  const two = () => [user({ plan: "pro", paidAt: PAID }), user({ plan: "pro_plus", paidAt: PAID })]

  it("adds monthly prices and a twelfth of yearly ones", () => {
    const [a, b] = two()
    const report = buildRevenueReport(
      [a!, b!],
      data({
        billing: [billing(a!.id), billing(b!.id)],
        priceFacts: [price(a!.id, "month", 999), price(b!.id, "year", 19900)],
      })
    )

    expect(report.estimate).toEqual({
      available: true,
      cents: Math.round(999 + 19900 / 12),
      currency: "usd",
      subscriptions: 2,
    })
    expect(report.paying.map((row) => row.cadence).sort()).toEqual(["monthly", "yearly"])
  })

  it("uses the latest stored event of the subscription", () => {
    const account = user({ plan: "pro", paidAt: PAID })
    const report = buildRevenueReport(
      [account],
      data({
        billing: [billing(account.id)],
        priceFacts: [
          price(account.id, "year", 9900),
          price(account.id, "month", 999, { processedAt: "2026-10-01T00:00:00Z" }),
        ],
      })
    )

    expect(report.paying[0]?.cadence).toBe("yearly")
  })

  it.each([
    ["no stored price", []],
    ["a discount", [{ discounted: true }]],
  ])("does not estimate with %s on any account", (_, patch) => {
    const [a, b] = two()
    const report = buildRevenueReport(
      [a!, b!],
      data({
        billing: [billing(a!.id), billing(b!.id)],
        priceFacts: [
          price(a!.id, "month", 999),
          ...patch.map((extra) => price(b!.id, "month", 1999, extra)),
        ],
      })
    )

    expect(report.estimate).toMatchObject({ available: false })
    expect((report.estimate as { why: string }).why).toContain("1 of 2")
  })

  it("does not price an event of a different subscription", () => {
    const account = user({ plan: "pro", paidAt: PAID })
    const report = buildRevenueReport(
      [account],
      data({ billing: [billing(account.id)], priceFacts: [price("other", "month", 999)] })
    )

    expect(report.estimate.available).toBe(false)
  })
})

function event(profileId: string, extra: Partial<WallEventRow> = {}): WallEventRow {
  return {
    profileId,
    event: "sales_wall_clicked",
    wall: "playlist_limit",
    capability: null,
    firstAt: "2026-11-05T00:00:00Z",
    lastAt: "2026-11-05T00:00:00Z",
    windowCount: 1,
    windowFirstAt: "2026-11-05T00:00:00Z",
    ...extra,
  }
}

describe("wall funnel", () => {
  const checkout = (id: string, at: string) => ({ profile_id: id, processed_at: at })

  it("follows the same account from the click to the payment", () => {
    const buyer = user({ plan: "pro" })
    const looker = user()
    const before = user({ plan: "pro" })
    const funnel = buildWallFunnel(
      [buyer, looker, before],
      {
        truncated: false,
        rows: [
          event(buyer.id, { windowCount: 3 }),
          event(buyer.id, { event: "checkout_started", wall: null, lastAt: "2026-11-06T00:00:00Z" }),
          event(looker.id),
          event(before.id),
        ],
      },
      [checkout(buyer.id, "2026-11-06T00:00:00Z"), checkout(before.id, "2026-11-01T00:00:00Z")],
      NOW
    )
    const wall = funnel.walls!.find((row) => row.wall === "playlist_limit")!

    expect(wall).toMatchObject({ clicks: 5, accounts: 3, startedAfter: 1, paidAfter: 1 })
    expect(wall.paidRate.rate).toBeNull()
    expect(funnel).toMatchObject({ checkoutAccounts: 1, paidAccounts: 2 })
  })

  it("gives a rate from 20 accounts on", () => {
    const users = Array.from({ length: 20 }, () => user())
    const funnel = buildWallFunnel(
      users,
      { truncated: false, rows: users.map((u) => event(u.id)) },
      [],
      NOW
    )

    expect(funnel.walls![0]!.paidRate.rate).toBe(0)
  })

  it("leaves out courtesy, unknown accounts and old checkouts", () => {
    const comped = user({ plan: "courtesy" })
    const funnel = buildWallFunnel(
      [comped],
      { truncated: false, rows: [event(comped.id), event("deleted")] },
      [checkout(comped.id, "2026-12-01T00:00:00Z")],
      NOW
    )

    expect(funnel.walls!.every((row) => row.accounts === 0)).toBe(true)
    expect(funnel.paidAccounts).toBe(0)
  })

  it("says unknown, not zero, without PostHog", () => {
    const funnel = buildWallFunnel([user()], null, [], NOW)

    expect(funnel.walls).toBeNull()
    expect(funnel.checkoutAccounts).toBeNull()
  })

  it("lists what was on record before the first payment, strongest first", () => {
    const rows = [
      event("a", { event: "sales_wall_shown" }),
      event("a"),
      event("a", { event: "plan_limit_reached", wall: null, capability: "ai_ordering" }),
      event("a", { wall: "multi_set_split", firstAt: "2026-11-20T00:00:00Z" }),
      event("b", { wall: "score_improved" }),
    ]

    expect(wallsBefore("a", PAID, { rows, truncated: false })).toEqual([
      { wall: "playlist_limit", how: "clicked" },
      { wall: "ai_ordering_limit", how: "hit the limit" },
    ])
  })
})

describe("opportunities", () => {
  const find = (users: BackstageUserRow[], id: string) =>
    buildOpportunities(users, computeUserKpis(users, NOW), NOW).find((o) => o.id === id)

  it("points at who paid and stopped, as high, without a name", () => {
    const found = find(
      [user({ name: "Ada", paidAt: PAID }), user({ plan: "pro", paidAt: PAID })],
      "paid-and-stopped"
    )

    expect(found).toMatchObject({ severity: "high", figure: "1" })
    expect(JSON.stringify(found)).not.toContain("Ada")
    expect(found?.detail[0]).toContain("1 of 2")
    expect(found?.action?.href).toBe("/backstage?list=paid-and-stopped#users-table")
  })

  it("says both numbers at the playlist wall", () => {
    const found = find(
      [
        user({ playlistCount: 3 }),
        user({ paidAt: PAID }),
        user({ plan: "pro", paidAt: PAID }),
      ],
      "stuck-at-wall"
    )

    expect(found?.detail[0]).toContain("2 paid at least once and 1 pay today")
  })

  it("derives the sample a zero needs", () => {
    expect(minSampleForZero(0.02)).toBe(149)
    expect(minSampleForZero(0.1)).toBe(29)
    expect(minSampleForZero(0.9)).toBe(10)
    expect(minSampleForZero(0)).toBe(Number.POSITIVE_INFINITY)
  })

  const world = (inCountry: number) => [
    ...Array.from({ length: inCountry }, () => user({ countryCode: "AR" })),
    // 2 of 100 elsewhere.
    ...Array.from({ length: 100 }, (_, i) =>
      user({ countryCode: "ES", paidAt: i < 2 ? PAID : null })
    ),
  ]

  it("stays quiet when the zero is what 2% predicts", () => {
    expect(find(world(22), "country-no-paid")).toBeUndefined()
  })

  it("speaks once the zero is surprising", () => {
    const found = find(world(149), "country-no-paid")

    expect(found?.figure).toBe("149")
    expect(found?.detail[0]).toContain("2 of 100")
  })
})

describe("the reads", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.doUnmock("@/lib/supabase/server")
  })

  it("asks PostHog with its own row limit and reads the rows", async () => {
    vi.stubEnv("POSTHOG_PERSONAL_API_KEY", "test-key")
    vi.stubEnv("POSTHOG_PROJECT_ID", "1")
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        results: [["id", "sales_wall_clicked", "playlist_limit", "", "a", "b", 0, "1970"]],
      }),
    })
    vi.stubGlobal("fetch", fetchMock)
    const { fetchWallEvents } = await import("@/lib/backstage/posthog-reporting")

    const events = await fetchWallEvents()

    expect(events?.rows[0]).toMatchObject({ capability: null, windowFirstAt: null })
    expect(String(fetchMock.mock.calls[0]![1].body)).toContain("LIMIT 10000")
  })

  it("returns null, not a partial picture, when a read fails", async () => {
    vi.resetModules()
    const chain: Record<string, unknown> = {
      then: (resolve: (value: unknown) => unknown) =>
        resolve({ data: null, error: { message: "boom" }, count: null }),
    }
    for (const method of ["select", "eq", "in", "is", "not", "order", "range"]) {
      chain[method] = () => chain
    }
    vi.doMock("@/lib/supabase/server", () => ({
      getSupabaseAdminClient: () => ({ from: () => chain }),
    }))
    const { getRevenueData } = await import("@/services/backstage-revenue-service")

    expect(await getRevenueData()).toBeNull()
  })
})
