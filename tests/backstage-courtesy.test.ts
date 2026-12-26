import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { AiUsagePanel } from "@/app/(en)/backstage/AiUsagePanel"
import { KpiCards, kpiCards } from "@/app/(en)/backstage/KpiCards"
import { UsersTable } from "@/app/(en)/backstage/UsersTable"
import { UsersDashboard } from "@/app/(en)/backstage/UsersDashboard"
import { paidConversion } from "@/lib/backstage/acquisition"
import { attributeRow, buildAiUsageReport, planToday } from "@/lib/backstage/ai-usage"
import { buildOpportunities } from "@/lib/backstage/opportunities"
import { PLAN_CATEGORIES, planCategory } from "@/lib/backstage/plan-category"
import {
  buildBackstageUsers,
  buildUsersCsv,
  computeUserKpis,
  courtesyWithSubscription,
  sortUsers,
} from "@/lib/backstage/users"
import { createFakeSupabase, type FakeSupabase } from "./helpers/supabase-fake"

/**
 * Courtesy accounts (`COMP_PRO_PLUS_EMAILS`) are their own category on every
 * backstage screen, and "never used" is not "used and left".
 */

const NOW = new Date("2026-12-26T12:00:00Z")
const LIST = "Owner@Example.com, demo@example.com"

let fake: FakeSupabase

vi.mock("@/lib/supabase/server", () => ({ getSupabaseAdminClient: () => fake }))
const log = vi.hoisted(() => ({ logInfo: vi.fn(), logError: vi.fn(), logWarn: vi.fn() }))
vi.mock("@/lib/observability/logger", () => log)
vi.mock("@/lib/backstage/posthog-reporting", () => ({ fetchBackstagePersonFacts: async () => ({ facts: new Map(), truncated: false }) }))
vi.mock("@workos-inc/authkit-nextjs", () => ({ getWorkOS: vi.fn(), withAuth: vi.fn() }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }), redirect: vi.fn() }))

function profile(id: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    workos_user_id: `w-${id}`,
    email: `${id}@example.com`,
    created_at: "2026-10-10T00:00:00Z",
    updated_at: "2026-10-10T00:00:00Z",
    suspended_at: null as string | null,
    plan: "free",
    plan_status: null as string | null,
    last_seen_at: null as string | null,
    last_seen_country: null as string | null,
    first_touch_source: null,
    first_touch_medium: null,
    first_touch_landing: null,
    first_touch_recorded_at: null,
    ...extra,
  }
}

const PROFILES = [
  profile("owner"), // courtesy, nothing in Stripe
  profile("demo", { plan: "pro_plus", plan_status: "active" }), // courtesy that also pays
  profile("payer", { plan: "pro", plan_status: "active", last_seen_at: "2026-12-20T00:00:00Z" }),
  profile("plus", { plan: "pro_plus", plan_status: "past_due", last_seen_at: "2026-12-20T00:00:00Z" }),
  profile("lapsed", { plan: "pro", plan_status: "canceled" }),
  profile("left", { last_seen_at: "2026-10-11T00:00:00Z" }),
  profile("never"),
  profile("gone", { suspended_at: "2026-11-01T00:00:00Z" }),
]
const OWNED = ["owner", "owner", "owner", "payer", "plus", "left"].map((user_id) => ({ user_id }))
const ANALYSES = ["owner", "payer", "gone"].map((user_id) => ({
  user_id,
  created_at: "2026-10-12T00:00:00Z",
}))
const PAID_AT = new Map([
  ["demo", "2026-10-20T00:00:00Z"],
  ["payer", "2026-10-20T00:00:00Z"],
])

function rows() {
  return buildBackstageUsers(
    PROFILES,
    OWNED,
    ANALYSES,
    new Map(),
    new Map(),
    { paidAt: PAID_AT },
    NOW,
    LIST
  )
}

describe("the category", () => {
  it("wins over whatever Stripe left on the profile, as getProfileBilling does", () => {
    expect(planCategory({ email: "owner@example.com", plan: "free", planStatus: null }, LIST)).toBe("courtesy")
    expect(planCategory({ email: "demo@example.com", plan: "pro", planStatus: "active" }, LIST)).toBe("courtesy")
  })

  it("applies the Stripe status to everyone else, and an unset list comps nobody", () => {
    expect(planCategory({ email: "a@example.com", plan: "pro", planStatus: "active" }, LIST)).toBe("pro")
    expect(planCategory({ email: "a@example.com", plan: "pro", planStatus: "canceled" }, LIST)).toBe("free")
    expect(planCategory({ email: "a@example.com", plan: "gold", planStatus: "active" }, LIST)).toBe("free")
    expect(planCategory({ email: "owner@example.com", plan: "free", planStatus: null }, undefined)).toBe("free")
  })
})

describe("the KPIs", () => {
  const kpis = computeUserKpis(rows(), NOW)

  it("keeps courtesy out of paying, PRO+ and free", () => {
    expect(kpis).toMatchObject({
      freeUsers: 4,
      proUsers: 1,
      proPlusUsers: 1,
      payingUsers: 2,
      courtesyUsers: 2,
    })
    expect(kpis.freeUsers + kpis.proUsers + kpis.proPlusUsers + kpis.courtesyUsers).toBe(kpis.totalUsers)
  })

  it("splits who never used it from who used it and left, and the four add up", () => {
    // owner and left have a set and no recent visit; demo, lapsed and never have nothing.
    expect(kpis).toMatchObject({
      activeUsers30d: 2,
      usedAndLeftUsers: 2,
      neverUsedUsers: 3,
      suspendedUsers: 1,
    })
    expect(
      kpis.activeUsers30d + kpis.usedAndLeftUsers + kpis.neverUsedUsers + kpis.suspendedUsers
    ).toBe(kpis.totalUsers)
  })

  it("counts the courtesy account that also pays, without counting it as paying", () => {
    expect(courtesyWithSubscription(PROFILES, LIST)).toBe(1)
    expect(courtesyWithSubscription(PROFILES, undefined)).toBe(0)
  })

  it("names the total next to 'Reached value', and not under 'New'", () => {
    const cards = new Map(kpiCards(kpis, 1).map((card) => [card.label, card]))

    expect(cards.get("Reached value")).toMatchObject({
      value: 3,
      sub: "of all 8 users · ran an analysis, whenever they signed up",
    })
    expect(cards.get("New · 30 days")?.sub).not.toContain("analysis")
    expect(cards.get("Paying")?.sub).toBe("of all 8 users · 1 PRO · 1 PRO+ through Stripe, today")
    expect(cards.get("Gifted")?.sub).toContain("1 also has a live subscription")
    expect([...cards.values()].some((card) => card.sub.includes("dormant"))).toBe(false)
  })

  it("renders on an empty product without NaN", () => {
    const html = renderToStaticMarkup(
      createElement(KpiCards, { kpis: computeUserKpis([], NOW), courtesyWithSubscription: 0 })
    )

    expect(html).toContain("of all 0 users")
    expect(html).not.toContain("NaN")
  })
})

describe("every other place that reads the plan", () => {
  it("cohort bars and the table offer courtesy as its own plan", () => {
    const bars = renderToStaticMarkup(
      createElement(UsersDashboard, { users: rows(), range: { from: null, to: null }, periodLabel: "All time" })
    )
    const table = renderToStaticMarkup(
      createElement(UsersTable, { users: rows(), initialFilters: { plan: "courtesy" } })
    )

    expect(bars).toContain("Gifted")
    expect(table).toContain("2 of 8 users")
    expect(table).toContain("owner@example.com")
    expect(table).not.toContain("payer@example.com")
  })

  it("the free and PRO+ filters leave courtesy out", () => {
    const count = (plan: string) =>
      /(\d+) of 8 users/.exec(
        renderToStaticMarkup(createElement(UsersTable, { users: rows(), initialFilters: { plan } }))
      )?.[1]

    expect(PLAN_CATEGORIES.map(count)).toEqual(["4", "1", "1", "2"])
  })

  it("the CSV says courtesy, and sorting by plan puts it below the paying ones", () => {
    const line = buildUsersCsv(rows(), NOW).split("\n").find((row) => row.includes("owner@"))

    expect(line).toContain('"courtesy"')
    expect(sortUsers(rows(), { key: "plan", dir: "desc" }).slice(0, 4).map((user) => user.plan)).toEqual([
      "pro_plus",
      "pro",
      "courtesy",
      "courtesy",
    ])
  })

  it("Free → Pro leaves courtesy out of the count and out of what it is over", () => {
    expect(paidConversion(rows())).toMatchObject({
      signups: 6,
      courtesy: 2,
      courtesyWithCheckout: 1,
      paid: { count: 1, of: 6 },
      paidWithoutCheckout: 1, // plus: on PRO+, no checkout on record
    })
  })

  it("Opportunities does not put a courtesy account on the upgrade shortlist", () => {
    // owner has three sets: at the free wall, if it were free.
    const users = rows()
    const found = buildOpportunities(users, computeUserKpis(users, NOW), NOW)

    expect(found.map((item) => item.id)).not.toContain("stuck-at-wall")
  })

  it("AI usage reads the same category, and never credits its rows to Free", () => {
    const account = { id: "owner", email: "owner@example.com", plan: "free", planStatus: null }

    expect(planToday(account, LIST)).toBe("courtesy")
    expect(attributeRow(1, "courtesy")).toBe("planChanged")

    const report = buildAiUsageReport({
      now: NOW,
      courtesyList: LIST,
      quota: { available: true, truncated: false, rows: [{ profileId: "owner", periodStart: "2026-12-01", used: 1 }] },
      runs: { available: true, truncated: false, rows: [] },
      profiles: { available: true, truncated: false, rows: [account] },
    })

    expect(report.months[0].capped).toMatchObject({ free: 0, planChanged: 1 })
    expect(renderToStaticMarkup(createElement(AiUsagePanel, { report }))).toContain("Gifted today")
    // The list has an address with no account here: it must not travel.
    expect(JSON.stringify(report)).not.toContain("demo@example.com")
  })
})

describe("the services read the list on the server and hand on the category", () => {
  beforeEach(() => {
    fake = createFakeSupabase({
      profiles: [profile("owner"), profile("payer", { plan: "pro", plan_status: "active" })],
      playlists: [],
      analyses: [],
      billing_events: [],
      feature_usage: [{ id: "f1", profile_id: "owner", capability: "ai_ordering", period_start: "2026-12-01", used: 1 }],
      smart_order_runs: [],
    })
    vi.stubEnv("COMP_PRO_PLUS_EMAILS", "owner@example.com,nobody-here@example.com")
  })
  afterEach(() => vi.unstubAllEnvs())

  it("Users and AI usage agree, and an address without an account shows up nowhere", async () => {
    const { getBackstageUsersSnapshot } = await import("@/services/backstage-service")
    const { getAiUsageReport } = await import("@/services/ai-usage-service")
    const snapshot = await getBackstageUsersSnapshot()
    const report = await getAiUsageReport(NOW)

    expect(snapshot.users.find((user) => user.id === "owner")?.plan).toBe("courtesy")
    expect(snapshot.kpis).toMatchObject({ payingUsers: 1, courtesyUsers: 1, freeUsers: 0 })
    expect(report.top[0].planToday).toBe("courtesy")

    const everything = JSON.stringify([
      snapshot,
      report,
      log.logInfo.mock.calls,
      log.logWarn.mock.calls,
      log.logError.mock.calls,
    ])
    expect(everything).not.toContain("nobody-here")
  })
})
