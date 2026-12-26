import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { HealthLine } from "@/app/(en)/backstage/HealthLine"
import { kpiCards } from "@/app/(en)/backstage/KpiCards"
import { channelBreakdown } from "@/lib/backstage/acquisition"
import type { RevenueReport } from "@/lib/backstage/revenue"
import {
  audienceSummary,
  healthNotices,
  operationsSummary,
  originSummary,
  revenueSummary,
} from "@/lib/backstage/section-summaries"
import type { SmartOrderHealth } from "@/lib/backstage/smart-order-health"
import type { BackstageUserKpis } from "@/lib/backstage/users"

const summary = {
  total: 4,
  claude: 4,
  fallback: 0,
  byReason: [],
  lastClaudeAt: null,
  timing: null,
}
const healthy: SmartOrderHealth = { state: "healthy", summary, windowDays: 14 }

const report = {
  paying: [{ pastDue: true }, { pastDue: false }, { pastDue: false }, { pastDue: false }],
  stopped: [{ status: "canceled" }, { status: "canceled" }, { status: null }],
  estimate: { available: true, cents: 4996, currency: "usd", subscriptions: 4 },
} as unknown as RevenueReport

const fine = {
  health: healthy,
  privacyRequests: [{ daysUntilDue: 20 }],
  deletions: [{ daysLeft: 12 }],
  report: { ...report, paying: [] },
  posthog: { configured: true, truncated: false, failed: false },
}

const line = (input: Parameters<typeof healthNotices>[0]) =>
  renderToStaticMarkup(createElement(HealthLine, { notices: healthNotices(input) }))

describe("the line above the cards", () => {
  it("is not there when all is well", () => {
    expect(healthNotices(fine)).toEqual([])
    expect(line(fine)).toBe("")
    expect(healthNotices({ ...fine, health: { state: "idle", windowDays: 14 } })).toEqual([])
  })

  it.each([
    [{ health: { state: "down", reason: "unfunded", streak: 2, since: "", summary, windowDays: 14 } }, "operations", "Smart ordering is down"],
    [{ health: { state: "degraded", summary, windowDays: 14 } }, "operations", "Smart ordering is falling back"],
    [{ health: { state: "unknown", cause: "read_failed" } }, "operations", "Can&#x27;t tell if smart ordering works"],
    [{ privacyRequests: [{ daysUntilDue: 3 }] }, "operations", "1 privacy request due in 3 days"],
    [{ privacyRequests: [{ daysUntilDue: -1 }] }, "operations", "1 privacy request overdue"],
    [{ deletions: [{ daysLeft: -2 }] }, "operations", "1 deletion overdue"],
    [{ report }, "revenue", "1 payment failing"],
    [{ report: null }, "revenue", "Billing could not be read"],
    [{ posthog: { configured: false, truncated: false, failed: true } }, "origin", "PostHog is not set up"],
    [{ posthog: { configured: true, truncated: false, failed: true } }, "origin", "PostHog is not answering"],
    [{ posthog: { configured: true, truncated: true, failed: false } }, "origin", "PostHog data is cut off"],
  ])("links to its section: %j", (problem, section, text) => {
    const html = line({ ...fine, ...problem } as Parameters<typeof healthNotices>[0])

    expect(html).toContain('role="alert"')
    expect(html).toContain(`href="#${section}"`)
    expect(html).toContain(text)
  })
})

describe("section headers", () => {
  it("take their numbers from the panels' data", () => {
    expect(revenueSummary(report)).toBe("$49.96 a month · 4 paying · 1 payment failing · 3 stopped")
    expect(revenueSummary(null)).toBe("billing could not be read")

    const user = (firstTouchSource: string | null) => ({ firstTouchSource }) as never
    const channels = channelBreakdown([
      ...Array.from({ length: 16 }, () => user(null)),
      ...["chatgpt", "perplexity", "chatgpt", "google"].map(user),
    ])
    expect(originSummary(channels)).toBe("80% unknown · AI 3 · Google 1")

    expect(
      audienceSummary([
        { key: "US", count: 41 },
        { key: "ES", count: 23 },
        { key: "FR", count: 2 },
      ])
    ).toBe("3 countries · United States 41 · Spain 23")

    expect(operationsSummary({ privacyRequests: 0, deletions: 0, health: healthy })).toBe(
      "0 privacy requests · 0 deletions · smart ordering working"
    )
  })
})

describe("KPI cards", () => {
  const kpis = {
    totalUsers: 361,
    suspendedUsers: 0,
    activeUsers30d: 54,
    usedAndLeftUsers: 173,
    neverUsedUsers: 134,
    usersWithAnalyses: 126,
    newUsers30d: 72,
    payingUsers: 4,
    proUsers: 3,
    proPlusUsers: 1,
    courtesyUsers: 2,
  } as BackstageUserKpis

  it("say one line of six words at most", () => {
    expect(kpiCards(kpis, 1).map((card) => card.sub)).toEqual([
      "0 suspended",
      "15% of 361",
      "48% of 361",
      "37% of 361",
      "35% ran an analysis",
      "20% of 361",
      "3 PRO · 1 PRO+",
      "PRO+ without paying",
    ])
    for (const card of kpiCards({ ...kpis, totalUsers: 12 }, 1)) {
      expect(card.sub.split(" ").length).toBeLessThanOrEqual(6)
      expect(card.sub).not.toContain("%")
      expect(card.info).not.toBe("")
    }
  })
})
