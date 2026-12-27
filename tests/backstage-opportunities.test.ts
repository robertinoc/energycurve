import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { OpportunitiesPanel } from "@/app/(en)/backstage/OpportunitiesPanel"
import {
  MIN_COHORT_FOR_TREND,
  buildOpportunities,
  notChecked,
  signupsThisMonth,
  type OpportunitySources,
} from "@/lib/backstage/opportunities"
import { OPPORTUNITY_WORK } from "@/lib/backstage/opportunity-work"
import type { RevenueData } from "@/lib/backstage/revenue"
import {
  computeUserKpis,
  type BackstageUserRow,
} from "@/lib/backstage/users"

const NOW = new Date("2026-11-28T12:00:00Z")

function user(overrides: Partial<BackstageUserRow> = {}): BackstageUserRow {
  return {
    id: overrides.id ?? Math.random().toString(36).slice(2),
    email: overrides.email ?? "dj@example.com",
    name: overrides.name ?? null,
    createdAt: overrides.createdAt ?? "2026-09-01T00:00:00Z",
    lastSeenAt: overrides.lastSeenAt ?? "2026-11-27T00:00:00Z",
    lastSeenObserved: true,
    suspendedAt: overrides.suspendedAt ?? null,
    plan: overrides.plan ?? "free",
    countryCode: overrides.countryCode ?? null,
    utmSource: null,
    referrerDomain: null,
    playlistCount: overrides.playlistCount ?? 1,
    analysisCount: overrides.analysisCount ?? 1,
    analysisCount30d: overrides.analysisCount30d ?? 0,
    analysisCount90d: overrides.analysisCount90d ?? 0,
    lastAnalysisAt: overrides.lastAnalysisAt ?? null,
    firstAnalysisAt:
      overrides.firstAnalysisAt !== undefined
        ? overrides.firstAnalysisAt
        : (overrides.analysisCount ?? 1) > 0
          ? "2026-09-02T00:00:00Z"
          : null,
    firstTouchSource: overrides.firstTouchSource ?? null,
    firstTouchMedium: overrides.firstTouchMedium ?? null,
    firstTouchLanding: null,
    paidAt: overrides.paidAt ?? null,
  }
}

const REVENUE: RevenueData = {
  billing: [],
  endings: [],
  priceFacts: [],
  checkouts: [],
  orphanCheckouts: 0,
}
const SOURCES: OpportunitySources = {
  revenue: REVENUE,
  wallEvents: { rows: [], truncated: false },
  heardFrom: [],
}

function build(users: BackstageUserRow[], sources?: OpportunitySources, now = NOW) {
  return buildOpportunities(users, computeUserKpis(users, now), now, sources)
}

function byId(
  users: BackstageUserRow[],
  id: string,
  sources?: OpportunitySources,
  now = NOW
) {
  return build(users, sources, now).find((opportunity) => opportunity.id === id)
}

describe("activation trend", () => {
  const cohort = (
    count: number,
    activated: number,
    createdAt: string
  ): BackstageUserRow[] =>
    Array.from({ length: count }, (_, i) =>
      user({ createdAt, analysisCount: i < activated ? 1 : 0 })
    )

  it("flags a fall of 10 points or more as high", () => {
    const users = [
      ...cohort(20, 4, "2026-11-20T00:00:00Z"), // 20% últimos 28d
      ...cohort(20, 12, "2026-10-20T00:00:00Z"), // 60% los 28 anteriores
    ]
    const found = byId(users, "activation-trend")

    expect(found?.severity).toBe("high")
    expect(found).toMatchObject({ figure: "20%", line: "Falling: 60% the 4 weeks before" })
    expect(found?.detail[0]).toContain("4 of 20")
    expect(found?.detail[0]).toContain("12 of 20")
    expect(found?.accounts).toHaveLength(16)
  })

  it("says nothing below the cohort minimum — a rate from 5 users is noise", () => {
    const users = [
      ...cohort(MIN_COHORT_FOR_TREND - 1, 1, "2026-11-20T00:00:00Z"),
      ...cohort(20, 12, "2026-10-20T00:00:00Z"),
    ]

    expect(byId(users, "activation-trend")).toBeUndefined()
  })
})

describe("early drop and dormant power users", () => {
  it("counts signups older than two weeks with zero analyses", () => {
    const users = [
      user({ createdAt: "2026-11-01T00:00:00Z", analysisCount: 0, playlistCount: 0 }),
      user({ createdAt: "2026-11-27T00:00:00Z", analysisCount: 0, playlistCount: 0 }), // muy nuevo: no cuenta
      user({ analysisCount: 2 }),
    ]
    const found = byId(users, "early-drop")

    expect(found?.figure).toBe("1")
    expect(found?.accounts).toEqual([users[0]!.id])
    expect(found?.action?.href).toBe("/backstage?list=early-drop#users-table")
  })

  it("points at the power users who went quiet, without naming them", () => {
    const users = [
      user({
        name: "Hdiji Med",
        analysisCount: 8,
        lastSeenAt: "2026-09-01T00:00:00Z",
      }),
      user({ analysisCount: 1, lastSeenAt: "2026-11-27T00:00:00Z" }),
    ]
    const found = byId(users, "dormant-power-users")

    expect(found?.severity).toBe("high")
    expect(found?.accounts).toEqual([users[0]!.id])
    expect(JSON.stringify(found)).not.toContain("Hdiji Med")
  })

  it("suspended accounts trigger neither", () => {
    const users = [
      user({
        suspendedAt: "2026-10-01T00:00:00Z",
        createdAt: "2026-10-01T00:00:00Z",
        analysisCount: 0,
      }),
      user({
        suspendedAt: "2026-10-01T00:00:00Z",
        analysisCount: 9,
        lastSeenAt: "2026-09-01T00:00:00Z",
      }),
    ]

    expect(byId(users, "early-drop")).toBeUndefined()
    expect(byId(users, "dormant-power-users")).toBeUndefined()
  })
})

describe("stuck at the wall", () => {
  it("lists free users at the playlist limit as the upgrade shortlist", () => {
    const users = [
      user({ plan: "free", playlistCount: 3 }),
      user({ plan: "free", playlistCount: 4 }),
      user({ plan: "pro", playlistCount: 9 }),
    ]
    const found = byId(users, "stuck-at-wall")

    expect(found?.figure).toBe("2")
    expect(found?.accounts).toEqual([users[0]!.id, users[1]!.id])
  })
})

describe("channel contrast", () => {
  it("needs the rate minimum, then names best and worst", () => {
    const users = [
      // 25 de instagram, 20 activados (80%)
      ...Array.from({ length: 25 }, (_, i) =>
        user({ firstTouchSource: "instagram", analysisCount: i < 20 ? 1 : 0 })
      ),
      // 20 de chatgpt, 2 activados (10%)
      ...Array.from({ length: 20 }, (_, i) =>
        user({ firstTouchSource: "chatgpt", analysisCount: i < 2 ? 1 : 0 })
      ),
    ]
    const found = byId(users, "channel-contrast")

    expect(found).toMatchObject({ title: "Best channel: Instagram", figure: "80%" })
    expect(found?.detail[0]).toContain("AI")
  })

  it("stays silent when no channel reaches the sample", () => {
    const users = Array.from({ length: 5 }, () =>
      user({ firstTouchSource: "instagram" })
    )

    expect(byId(users, "channel-contrast")).toBeUndefined()
  })
})

describe("money", () => {
  it("counts the accounts whose last charge failed", () => {
    const users = [
      user({ id: "late", plan: "pro", paidAt: "2026-10-01T00:00:00Z" }),
      user({ id: "fine", plan: "pro", paidAt: "2026-10-01T00:00:00Z" }),
    ]
    const billing = users.map(({ id }) => ({
      id,
      plan_status: id === "late" ? "past_due" : "active",
      plan_current_period_end: null,
      plan_cancel_at: null,
      plan_cancellation_feedback: null,
      stripe_subscription_id: null,
    }))
    const sources = { ...SOURCES, revenue: { ...REVENUE, billing } }

    expect(byId(users, "payment-failing", sources)).toMatchObject({
      severity: "high",
      figure: "1",
      accounts: ["late"],
    })
    expect(build(users, sources)[0]!.id).toBe("payment-failing")
    expect(byId(users, "payment-failing", SOURCES)).toBeUndefined()
  })

  it("counts checkouts opened in 90 days by accounts that never paid", () => {
    const started = (profileId: string, lastAt: string) => ({
      profileId,
      event: "checkout_started" as const,
      wall: null,
      capability: null,
      firstAt: lastAt,
      lastAt,
      windowCount: 1,
      windowFirstAt: lastAt,
    })
    const users = [
      user({ id: "left" }),
      user({ id: "old" }),
      user({ id: "paid", plan: "pro", paidAt: "2026-11-20T00:00:00Z" }),
      user({ id: "paid-then-left", paidAt: "2026-06-01T00:00:00Z" }),
      user({ id: "gifted", plan: "courtesy" }),
      user({ id: "never-opened" }),
    ]
    const sources = {
      ...SOURCES,
      wallEvents: {
        truncated: false,
        rows: [
          started("left", "2026-11-20T00:00:00Z"),
          started("old", "2026-07-01T00:00:00Z"),
          started("paid", "2026-11-20T00:00:00Z"),
          started("paid-then-left", "2026-11-20T00:00:00Z"),
          started("gifted", "2026-11-20T00:00:00Z"),
          started("deleted-account", "2026-11-20T00:00:00Z"),
        ],
      },
    }
    const found = byId(users, "checkout-unpaid", sources)

    expect(found).toMatchObject({ figure: "1", accounts: ["left"] })
    expect(found?.detail[0]).toContain("1 of 3")
  })

  it("says what it could not check instead of keeping quiet", () => {
    expect(notChecked(SOURCES)).toEqual([])
    expect(notChecked({ ...SOURCES, wallEvents: null })).toEqual([
      "unpaid checkouts (PostHog could not be read)",
    ])
    expect(notChecked({ ...SOURCES, revenue: null })).toHaveLength(2)
  })
})

describe("sign-ups this month", () => {
  const on = (day: string, count: number) =>
    Array.from({ length: count }, () => user({ createdAt: `${day}T10:00:00Z` }))

  it("compares the same days of both months", () => {
    const users = [...on("2026-11-05", 6), ...on("2026-10-05", 5), ...on("2026-10-30", 9)]

    expect(signupsThisMonth(users, NOW)).toEqual({
      current: 6,
      previous: 5,
      previousWhole: 14,
    })
    expect(byId(users, "signups-month")).toMatchObject({
      severity: "info",
      figure: "6",
      line: "5 by this day last month",
    })
  })

  it("does not run past a shorter previous month", () => {
    const users = [...on("2026-02-28", 3), ...on("2026-03-01", 4)]

    expect(signupsThisMonth(users, new Date("2026-03-31T12:00:00Z"))).toMatchObject({
      current: 4,
      previous: 3,
    })
  })

  it("asks for a look only when the fall is more than chance", () => {
    expect(
      byId([...on("2026-11-05", 5), ...on("2026-10-05", 30)], "signups-month")?.severity
    ).toBe("medium")
    expect(
      byId([...on("2026-11-05", 12), ...on("2026-10-05", 18)], "signups-month")?.severity
    ).toBe("info")
  })
})

describe("work already done", () => {
  const LATER = new Date("2027-02-20T12:00:00Z")
  const analysedAfter = (createdAt: string, days: number, count: number) =>
    Array.from({ length: count }, () =>
      user({
        createdAt,
        firstAnalysisAt: new Date(Date.parse(createdAt) + days * 86_400_000).toISOString(),
      })
    )

  it("a shipped fix leaves the open list, until the new accounts say otherwise", () => {
    const old = analysedAfter("2026-10-01T00:00:00Z", 5, 30)
    const slow = analysedAfter("2027-01-05T00:00:00Z", 5, 10)
    const quick = analysedAfter("2027-01-05T00:00:00Z", 0, 10)
    const time = (users: BackstageUserRow[]) =>
      byId(users, "slow-time-to-value", SOURCES, LATER)

    expect(time(old)).toMatchObject({ solved: true, figure: "5 days" })
    expect(time([...old, ...quick])).toMatchObject({ solved: true })
    expect(time([...old, ...slow])).toMatchObject({ solved: false })
  })

  it("so does the origin, counting an answer as an origin", () => {
    const old = Array.from({ length: 30 }, () => user({}))
    const fresh = Array.from({ length: 20 }, (_, i) =>
      user({ id: `new-${i}`, createdAt: "2027-01-05T00:00:00Z" })
    )
    const heardFrom = fresh.map(({ id }) => ({
      id,
      heard_from: "friend",
      heard_from_shown_at: "2027-01-05T00:00:00Z",
      heard_from_answered_at: "2027-01-05T00:00:00Z",
    }))
    const origin = (rows: OpportunitySources["heardFrom"], users = [...old, ...fresh]) =>
      byId(users, "unknown-origin", { ...SOURCES, heardFrom: rows }, LATER)

    expect(origin([], old)).toMatchObject({ solved: true, figure: "100%" })
    expect(origin(heardFrom)).toMatchObject({ solved: true })
    expect(origin([])).toMatchObject({ solved: false })
    // Unreadable answers can't prove the question failed.
    expect(origin(null)).toMatchObject({ solved: true })
  })

  it("is backed by something that still exists and is still open", () => {
    const read = (path: string) => readFileSync(join(__dirname, "..", path), "utf8")
    const pendientes = read("docs/pendientes-robertino.md")
    const roadmap = read("docs/roadmap-2027/roadmap.html")

    for (const [id, work] of Object.entries(OPPORTUNITY_WORK)) {
      const { source } = work

      if ("pendientes" in source) {
        expect(pendientes, id).toContain(`\n| ${source.pendientes} | `)
      } else if ("roadmap" in source) {
        expect(roadmap, id).toContain(`"${source.roadmap}"`)
        expect(roadmap, id).not.toContain(`"${source.roadmap}":"done"`)
      } else if ("file" in source) {
        expect(existsSync(join(__dirname, "..", source.file)), id).toBe(true)
      }

      expect(Boolean(work.since), id).toBe(work.state === "shipped")
    }
  })
})

describe("the board", () => {
  const users = [
    user({ email: "quiet@example.com", name: "Quiet Name", analysisCount: 5, lastSeenAt: "2026-09-01T00:00:00Z" }),
    user({ email: "gone@example.com", name: "Gone Name", paidAt: "2026-09-10T00:00:00Z" }),
    user({ email: "wall@example.com", playlistCount: 3 }),
    ...Array.from({ length: 30 }, (_, i) =>
      user({
        email: `u${i}@example.com`,
        createdAt: i % 2 ? "2026-10-20T00:00:00Z" : "2026-11-20T00:00:00Z",
        analysisCount: i % 3,
        firstAnalysisAt: i % 3 ? "2026-12-20T00:00:00Z" : null,
      })
    ),
  ]
  const found = build(users, SOURCES)
  const html = renderToStaticMarkup(
    createElement(OpportunitiesPanel, { opportunities: found, notChecked: [] })
  )

  it("prints no name and no address", () => {
    expect(found.length).toBeGreaterThan(5)
    expect(html).not.toMatch(/@example\.com|Quiet Name|Gone Name/)
  })

  it("keeps the card to one short line, with the rest behind See more", () => {
    for (const item of found) {
      expect(item.line.length, item.id).toBeLessThanOrEqual(46)
      expect(item.work?.text.length ?? 0, item.id).toBeLessThanOrEqual(50)
      expect(item.detail.length, item.id).toBeGreaterThan(0)
    }
    expect(html.match(/See more/g)).toHaveLength(found.length)
  })

  it("puts what is solved apart, closed", () => {
    const [open, solved] = html.split("Already acted on")

    expect(open).not.toContain("Unknown origin")
    expect(solved).toContain("Unknown origin")
    expect(html).not.toContain("<details open")
  })
})

describe("ordering and emptiness", () => {
  it("sorts high before medium before info", () => {
    const users = [
      // dormido con valor (high) + muro (medium)
      user({ analysisCount: 5, lastSeenAt: "2026-09-01T00:00:00Z" }),
      user({ plan: "free", playlistCount: 3 }),
    ]
    const severities = build(users).map((opportunity) => opportunity.severity)

    expect(severities).toEqual([...severities].sort((a, b) => {
      const order = { high: 0, medium: 1, info: 2 } as const

      return order[a] - order[b]
    }))
  })

  it("an empty dataset flags nothing", () => {
    expect(build([])).toEqual([])
  })
})

describe("where the panel lives", () => {
  const ROOT = join(__dirname, "..")

  it("is its own tab, not a block inside Users — that page got crowded", () => {
    const opportunitiesPage = readFileSync(
      join(ROOT, "app/(en)/backstage/opportunities/page.tsx"),
      "utf8"
    )
    const usersPage = readFileSync(join(ROOT, "app/(en)/backstage/page.tsx"), "utf8")
    const nav = readFileSync(join(ROOT, "app/(en)/backstage/BackstageNav.tsx"), "utf8")
    const layout = readFileSync(join(ROOT, "app/(en)/backstage/layout.tsx"), "utf8")

    expect(opportunitiesPage).toContain("<OpportunitiesPanel")
    expect(usersPage).not.toContain("OpportunitiesPanel")
    expect(nav).toContain("/backstage/opportunities")
    // The new page renders inside the layout whose guard runs first.
    expect(layout).toMatch(/const session = await requireBackstageSession\(\)/)
  })
})
