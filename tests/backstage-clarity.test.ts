import { createElement, type ComponentProps } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { HealthLine, HiddenNotices, NoticesProvider } from "@/app/(en)/backstage/Notices"
import { kpiCards } from "@/app/(en)/backstage/KpiCards"
import { channelBreakdown } from "@/lib/backstage/acquisition"
import {
  SNOOZE_MS,
  hide,
  parseHidden,
  prune,
  serializeHidden,
  type HiddenEntry,
} from "@/lib/backstage/hidden-notices"
import { BACKSTAGE_MESSAGE_TEMPLATES } from "@/lib/backstage/message-templates"
import type { RevenueReport } from "@/lib/backstage/revenue"
import {
  audienceSummary,
  healthProblems,
  toNotices,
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

const account = {
  id: "u1",
  email: "dj@musica.io",
  name: null,
  periodEnd: "2026-12-20T10:00:00Z",
  stripeCustomerId: "cus_123",
}
const fine: Parameters<typeof healthProblems>[0] = {
  health: healthy,
  privacyRequests: [{ id: "r0", daysUntilDue: 20 }],
  deletions: [{ profileId: "d0", daysLeft: 12 }],
  failing: [],
  posthog: { configured: true, truncated: false, failed: false },
}

const notices = (input: Parameters<typeof healthProblems>[0]) => toNotices(healthProblems(input))

/** The line and the hidden count, as the server paints them with this cookie. */
function paint(
  input: Parameters<typeof healthProblems>[0],
  hidden: HiddenEntry[] = [],
  now = 0
) {
  return renderToStaticMarkup(
    createElement(
      NoticesProvider,
      { problems: healthProblems(input), hidden, now, unread: [] } as unknown as ComponentProps<
        typeof NoticesProvider
      >,
      createElement(HealthLine),
      createElement(HiddenNotices)
    )
  )
}

describe("the line above the cards", () => {
  it("is not there when all is well", () => {
    expect(notices(fine)).toEqual([])
    expect(paint(fine)).toBe("")
    expect(notices({ ...fine, health: { state: "idle", windowDays: 14 } })).toEqual([])
  })

  it.each([
    [{ health: { state: "down", reason: "unfunded", streak: 2, since: "", summary, windowDays: 14 } }, "operations", "Smart ordering is down"],
    [{ health: { state: "degraded", summary, windowDays: 14 } }, "operations", "Smart ordering is falling back"],
    [{ health: { state: "unknown", cause: "read_failed" } }, "operations", "Can&#x27;t tell if smart ordering works"],
    [{ privacyRequests: [{ id: "r1", daysUntilDue: 3 }] }, "operations", "1 privacy request due in 3 days"],
    [{ privacyRequests: [{ id: "r1", daysUntilDue: -1 }] }, "operations", "1 privacy request overdue"],
    [{ deletions: [{ profileId: "d1", daysLeft: -2 }] }, "operations", "1 deletion overdue"],
    [{ failing: [account] }, "revenue", "Payment failing: dj@musica.io"],
    [{ failing: [account, { ...account, id: "u2" }] }, "revenue", "2 payments failing"],
    [{ failing: null }, "revenue", "Billing could not be read"],
    [{ posthog: { configured: false, truncated: false, failed: true } }, "origin", "PostHog is not set up"],
    [{ posthog: { configured: true, truncated: false, failed: true } }, "origin", "PostHog is not answering"],
    [{ posthog: { configured: true, truncated: true, failed: false } }, "origin", "PostHog data is cut off"],
  ])("links to its section: %j", (problem, section, text) => {
    const html = paint({ ...fine, ...problem } as Parameters<typeof healthProblems>[0])

    expect(html).toContain('role="alert"')
    expect(html).toContain(`href="#${section}"`)
    expect(html).toContain(text)
  })
})

describe("payment actions", () => {
  it("open the customer in Stripe and offer to write, for one account", () => {
    const html = paint({ ...fine, failing: [account] })

    expect(html).toContain('href="https://dashboard.stripe.com/customers/cus_123"')
    expect(html).toContain('target="_blank"')
    expect(html).toContain("Write")
    expect(paint({ ...fine, failing: [account], stripeTestMode: true })).toContain(
      "dashboard.stripe.com/test/customers/cus_123"
    )
  })

  it("have no Stripe link without a customer id", () => {
    const html = paint({ ...fine, failing: [{ ...account, stripeCustomerId: null }] })

    expect(html).not.toContain("stripe.com")
    expect(html).toContain("Write")
  })

  it("leave the rest to Revenue when several fail", () => {
    const html = paint({ ...fine, failing: [account, { ...account, id: "u2" }] })

    expect(html).not.toContain("stripe.com")
    expect(html).not.toContain("Write")
  })

  it("write with a short template that doesn't talk about debt", () => {
    const template = BACKSTAGE_MESSAGE_TEMPLATES.find((t) => t.id === "payment_issue")!
    const text = `${template.subject} ${template.body("Hi,")}`

    expect(template.label).toBe("Payment issue")
    expect(text).not.toMatch(/debt|owe|overdue|outstanding|immediately|suspend/i)
    expect(text.split(/\s+/).length).toBeLessThan(80)
  })
})

describe("hiding a notice", () => {
  const now = Date.parse("2026-12-26T12:00:00Z")
  const failing = { ...fine, failing: [account] }
  const hidden = (input: Parameters<typeof healthProblems>[0]) =>
    notices(input).reduce<HiddenEntry[]>(
      (entries, notice) => hide(entries, notice.keys, notice.snooze, now),
      []
    )

  it("keeps that payment hidden, and says one is", () => {
    const html = paint(failing, hidden(failing), now + 400 * SNOOZE_MS)

    expect(html).not.toContain('role="alert"')
    expect(html).toContain("1 hidden notice")
    expect(html).toContain("Show")
  })

  it("still shows another account's payment", () => {
    const two = { ...fine, failing: [account, { ...account, id: "u2", email: "b@musica.io" }] }
    const html = paint(two, hidden(failing), now)

    expect(html).toContain("Payment failing: b@musica.io")
    expect(html).not.toContain("dj@musica.io")
  })

  it("shows the same account again when a new period fails", () => {
    const next = { ...fine, failing: [{ ...account, periodEnd: "2027-01-20T10:00:00Z" }] }

    expect(paint(next, hidden(failing), now)).toContain("Payment failing: dj@musica.io")
  })

  it("only puts a real risk off for 24 hours", () => {
    const risky: Parameters<typeof healthProblems>[0] = {
      ...fine,
      health: { state: "down", reason: "unfunded", streak: 2, since: "", summary, windowDays: 14 },
      privacyRequests: [{ id: "r1", daysUntilDue: 1 }],
      deletions: [{ profileId: "d1", daysLeft: -1 }],
      failing: null,
    }
    const entries = hidden(risky)

    expect(paint(risky, entries, now + SNOOZE_MS - 1)).not.toContain('role="alert"')
    expect(notices(risky).map((notice) => notice.snooze)).toEqual([true, true, true, true])

    const nextDay = paint(risky, entries, now + SNOOZE_MS)

    for (const text of ["Smart ordering is down", "1 privacy request due in 1 day", "1 deletion overdue", "Billing could not be read"]) {
      expect(nextDay).toContain(text)
    }
    expect(nextDay).toContain("Hide for 24 h")
  })

  it("never puts an email in the cookie", () => {
    const cookie = serializeHidden(hidden(failing))

    expect(decodeURIComponent(cookie)).toContain("payment:u1:2026-12-20")
    expect(decodeURIComponent(cookie)).not.toContain("@")
    expect(parseHidden(cookie)).toEqual(hidden(failing))
    expect(parseHidden("not json")).toEqual([])
  })

  it("forgets what is over, but not what it couldn't read", () => {
    const entries: HiddenEntry[] = [
      ["payment:u1:2026-12-20", 0],
      ["posthog_down", 0],
      ["ai:down", now - 1],
    ]

    expect(prune(entries, ["payment:u1:2026-12-20"], [], now)).toEqual([entries[0]])
    expect(prune(entries, [], ["payment:"], now)).toEqual([entries[0]])
    expect(prune(entries, [], [], now)).toEqual([])
  })

  it("leaves Revenue's own header as it was", () => {
    expect(revenueSummary(report)).toContain("1 payment failing")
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
