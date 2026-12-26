import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"

import { beforeEach, describe, expect, it, vi } from "vitest"

import { AiUsagePanel } from "@/app/(en)/backstage/AiUsagePanel"
import {
  AI_USAGE_PRECISION,
  attributeRow,
  buildAiUsageReport,
  monthsBack,
  utcMonth,
  type AiQuotaRow,
  type AiRunRow,
  type AiUsageProfile,
  type AiUsageRead,
} from "@/lib/backstage/ai-usage"

import { createFakeSupabase, type FakeSupabase } from "./helpers/supabase-fake"

/**
 * The backstage "AI usage" tab: AI orderings by month and by plan, and the
 * accounts that use them most.
 *
 * What these pin is less the arithmetic than the honesty: `smart_order_runs`
 * has no profile and `feature_usage` never counts PRO+, so the panel must say
 * "can't know" where that is the answer — never a zero, never a subtraction
 * dressed up as a PRO+ count.
 */

let fake: FakeSupabase

vi.mock("@/lib/supabase/server", () => ({ getSupabaseAdminClient: () => fake }))
vi.mock("@/lib/observability/logger", () => ({
  logInfo: vi.fn(),
  logWarn: vi.fn(),
  logError: vi.fn(),
}))
vi.mock("@workos-inc/authkit-nextjs", () => ({ getWorkOS: vi.fn(), withAuth: vi.fn() }))
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`)
  },
}))

const ROOT = join(__dirname, "..")
const NOW = new Date("2026-12-16T12:00:00Z")

function ok<T>(rows: T[]): AiUsageRead<T> {
  return { available: true, rows, truncated: false }
}

const run = (createdAt: string, source: AiRunRow["source"] = "claude"): AiRunRow => ({
  createdAt,
  source,
})

const usage = (profileId: string, periodStart: string, used: number): AiQuotaRow => ({
  profileId,
  periodStart,
  used,
})

const profile = (
  id: string,
  plan: string,
  planStatus: string | null = plan === "free" ? null : "active"
): AiUsageProfile => ({ id, email: `${id}@example.com`, plan, planStatus })

function report(input: {
  quota?: AiUsageRead<AiQuotaRow>
  runs?: AiUsageRead<AiRunRow>
  profiles?: AiUsageRead<AiUsageProfile>
}) {
  return buildAiUsageReport({
    now: NOW,
    quota: input.quota ?? ok([]),
    runs: input.runs ?? ok([]),
    profiles: input.profiles ?? ok([]),
  })
}

describe("which month a record belongs to", () => {
  it("uses the UTC month, the clock the allowance resets on", () => {
    // 23:30 UTC on the 30th is already December in Madrid. The counter
    // (`currentPeriodStart`) says November, so the panel must too.
    expect(utcMonth("2026-11-30T23:30:00Z")).toBe("2026-11")
    expect(utcMonth("2026-12-01T00:30:00+01:00")).toBe("2026-11")
    expect(utcMonth("not a date")).toBeNull()
  })

  it("walks back across a year boundary", () => {
    expect(monthsBack("2026-02", 4)).toEqual(["2026-02", "2026-01", "2025-12", "2025-11"])
  })
})

describe("AI orderings by month, all plans together (smart_order_runs)", () => {
  it("counts AI-made orders and fallbacks per UTC month", () => {
    const { months } = report({
      runs: ok([
        run("2026-11-27T10:00:00Z"),
        run("2026-11-30T23:30:00Z"),
        run("2026-11-28T10:00:00Z", "fallback"),
        run("2026-12-02T10:00:00Z"),
      ]),
    })

    const byMonth = Object.fromEntries(months.map((m) => [m.month, m]))

    expect(byMonth["2026-12"]).toMatchObject({ aiOrders: 1, fallbacks: 0, runsPartial: false })
    expect(byMonth["2026-11"]).toMatchObject({ aiOrders: 2, fallbacks: 1, runsPartial: true })
  })

  it("calls a month before the first record unrecorded, not zero", () => {
    const { months, runsSince } = report({ runs: ok([run("2026-11-27T10:00:00Z")]) })
    const october = months.find((m) => m.month === "2026-10")!

    expect(runsSince).toBe("2026-11-27T10:00:00.000Z")
    expect(october.aiOrders).toBeNull()
    expect(october.fallbacks).toBeNull()
  })

  it("calls a quiet month after the first record zero, because it was recorded", () => {
    const { months } = report({ runs: ok([run("2026-10-05T10:00:00Z")]) })

    expect(months.find((m) => m.month === "2026-11")!.aiOrders).toBe(0)
  })

  it("knows nothing when the table can't be read", () => {
    const { months, runs } = report({ runs: { available: false, cause: "not_migrated" } })

    expect(runs).toEqual({ available: false, cause: "not_migrated" })
    expect(months.every((m) => m.aiOrders === null && m.fallbacks === null)).toBe(true)
  })

  it("shows twelve months, newest first, ending at the current one", () => {
    const { months } = report({})

    expect(months).toHaveLength(12)
    expect(months[0].month).toBe("2026-12")
    expect(months[11].month).toBe("2026-01")
  })
})

describe("AI orderings by plan (feature_usage)", () => {
  it("splits the capped counter by today's plan", () => {
    const { months } = report({
      quota: ok([
        usage("free-1", "2026-12-01", 1),
        usage("free-2", "2026-12-01", 1),
        usage("pro-1", "2026-12-01", 3),
        usage("pro-1", "2026-11-01", 2),
      ]),
      profiles: ok([profile("free-1", "free"), profile("free-2", "free"), profile("pro-1", "pro")]),
    })

    expect(months[0].capped).toEqual({ total: 5, free: 2, pro: 3, planChanged: 0, accounts: 3 })
    expect(months[1].capped).toEqual({ total: 2, free: 0, pro: 2, planChanged: 0, accounts: 1 })
  })

  it("never puts a row under PRO+: a PRO+ account can't have written it", () => {
    const { months } = report({
      quota: ok([usage("now-plus", "2026-12-01", 1)]),
      profiles: ok([profile("now-plus", "pro_plus")]),
    })

    expect(months[0].capped).toMatchObject({ free: 0, pro: 0, planChanged: 1 })
  })

  it("calls a count above today's cap a plan change, not a Free number", () => {
    // Three AI orders in a month is a PRO allowance. Today the account is
    // Free (its PRO lapsed), so it can't be Free's.
    expect(attributeRow(3, "free")).toBe("planChanged")
    expect(attributeRow(1, "free")).toBe("free")
    expect(attributeRow(3, "pro")).toBe("pro")
    expect(attributeRow(1, "pro_plus")).toBe("planChanged")
  })

  it("applies Stripe's status the way the users table does", () => {
    const { months } = report({
      quota: ok([usage("lapsed", "2026-12-01", 1), usage("late", "2026-12-01", 2)]),
      profiles: ok([profile("lapsed", "pro", "canceled"), profile("late", "pro", "past_due")]),
    })

    // A cancelled PRO is entitled to Free today; a past-due one is still PRO.
    expect(months[0].capped).toMatchObject({ free: 1, pro: 2, planChanged: 0 })
  })

  it("has no PRO+ figure anywhere in the report", () => {
    const { months } = report({
      runs: ok([run("2026-12-01T10:00:00Z"), run("2026-12-02T10:00:00Z")]),
      quota: ok([usage("a", "2026-12-01", 1)]),
      profiles: ok([profile("a", "free")]),
    })

    // Two AI orders, one counted to a capped account. The other one could be
    // PRO+, or a capped order the counter missed: the report doesn't guess.
    expect(Object.keys(months[0].capped!)).not.toContain("proPlus")
    expect(JSON.stringify(months[0])).not.toMatch(/pro_?plus/i)
  })

  it("says unknown, not zero, when feature_usage can't be read", () => {
    const { months, top } = report({ quota: { available: false, cause: "read_failed" } })

    expect(months.every((m) => m.capped === null)).toBe(true)
    expect(top).toEqual([])
  })
})

describe("the accounts that use it most", () => {
  it("ranks capped accounts by counted AI orders, with the address the backstage uses", () => {
    const { top } = report({
      quota: ok([
        usage("a", "2026-10-01", 3),
        usage("a", "2026-11-01", 3),
        usage("b", "2026-12-01", 3),
        usage("c", "2026-12-01", 1),
      ]),
      profiles: ok([profile("a", "pro"), profile("b", "pro"), profile("c", "free")]),
    })

    expect(top.map((t) => t.email)).toEqual(["a@example.com", "b@example.com", "c@example.com"])
    expect(top[0]).toMatchObject({ total: 6, thisMonth: 0, months: 2, planToday: "pro" })
    expect(top[1]).toMatchObject({ total: 3, thisMonth: 3, months: 1 })
  })

  it("lists ten, not a directory", () => {
    const rows = Array.from({ length: 25 }, (_, i) => usage(`p${i}`, "2026-12-01", 1))
    const { top } = report({ quota: ok(rows), profiles: ok([]) })

    expect(top).toHaveLength(10)
    // Without profiles it names the id, and says nothing it doesn't know.
    expect(top[0].email).toBeNull()
  })
})

describe("the reads (services/ai-usage-service.ts)", () => {
  beforeEach(() => {
    fake = createFakeSupabase({
      profiles: [
        { id: "a", email: "a@example.com", plan: "pro", plan_status: "active" },
        { id: "b", email: "b@example.com", plan: "free", plan_status: null },
      ],
      feature_usage: [
        { id: "u1", profile_id: "a", capability: "ai_ordering", period_start: "2026-12-01", used: 2 },
        { id: "u2", profile_id: "b", capability: "ai_ordering", period_start: "2026-12-01", used: 1 },
        // Another capability's counter must not leak into AI orderings.
        { id: "u3", profile_id: "b", capability: "custom_taxonomy", period_start: "2026-12-01", used: 9 },
      ],
      smart_order_runs: [
        { id: "r1", created_at: "2026-12-01T10:00:00Z", source: "claude", reason: null },
        { id: "r2", created_at: "2026-12-02T10:00:00Z", source: "fallback", reason: "timeout" },
      ],
    })
  })

  it("reads only ai_ordering counters, and builds the report", async () => {
    const { getAiUsageReport } = await import("@/services/ai-usage-service")
    const result = await getAiUsageReport(NOW)

    expect(result.months[0]).toMatchObject({
      aiOrders: 1,
      fallbacks: 1,
      capped: { total: 3, free: 1, pro: 2, planChanged: 0, accounts: 2 },
    })
    expect(result.top.map((t) => t.email)).toEqual(["a@example.com", "b@example.com"])
  })

  it("never writes", async () => {
    const { getAiUsageReport } = await import("@/services/ai-usage-service")
    await getAiUsageReport(NOW)

    expect(fake.log.every((statement) => statement.op === "select")).toBe(true)
  })

  it("pages past PostgREST's 1,000 rows", async () => {
    fake = createFakeSupabase({
      profiles: [],
      feature_usage: [],
      smart_order_runs: Array.from({ length: 1500 }, (_, i) => ({
        id: `r${String(i).padStart(5, "0")}`,
        created_at: "2026-12-03T10:00:00Z",
        source: "claude",
      })),
    })
    const { getAiUsageReport } = await import("@/services/ai-usage-service")

    expect((await getAiUsageReport(NOW)).months[0].aiOrders).toBe(1500)
  })

  it("turns a missing smart_order_runs into 'not migrated', and keeps the rest", async () => {
    fake.failNext("smart_order_runs", 'relation "public.smart_order_runs" does not exist')
    const { getAiUsageReport } = await import("@/services/ai-usage-service")
    const result = await getAiUsageReport(NOW)

    expect(result.runs).toEqual({ available: false, cause: "not_migrated" })
    expect(result.months[0].aiOrders).toBeNull()
    expect(result.months[0].capped?.total).toBe(3)
  })
})

describe("what the panel says", () => {
  function html(input: Parameters<typeof report>[0]) {
    return renderToStaticMarkup(createElement(AiUsagePanel, { report: report(input) }))
      .replace(/&#x27;/g, "'")
  }

  it("states every limit, in the same words as the precision table", () => {
    const markup = html({})

    for (const item of AI_USAGE_PRECISION) {
      expect(markup).toContain(item.figure)
    }
    expect(markup).toContain("PRO+ and courtesy accounts are not counted")
  })

  it("shows PRO+ as unknowable in every month, never as a number", () => {
    const markup = html({
      runs: ok([run("2026-12-01T10:00:00Z")]),
      quota: ok([usage("a", "2026-12-01", 1)]),
      profiles: ok([profile("a", "free")]),
    })

    expect(markup.match(/no record/g)).toHaveLength(12)
  })

  it("names an unreadable table instead of printing zeros", () => {
    const markup = html({ runs: { available: false, cause: "not_migrated" } })

    expect(markup).toContain("smart_order_runs: the table doesn't exist in this environment")
    expect(markup).toContain("not zero, unknown")
  })
})

describe("only admins reach it", () => {
  it("is a page inside the guarded backstage layout, with its own tab", () => {
    const page = readFileSync(join(ROOT, "app/(en)/backstage/ai-usage/page.tsx"), "utf8")
    const nav = readFileSync(join(ROOT, "app/(en)/backstage/BackstageNav.tsx"), "utf8")

    expect(page).toContain("<AiUsagePanel")
    expect(page).toContain("getAiUsageReport()")
    expect(nav).toContain("/backstage/ai-usage")
    // The page's own guard runs before its read; the layout's wouldn't stop it.
    expect(page.indexOf("await requireBackstageSession()")).toBeGreaterThan(-1)
    expect(page.indexOf("await requireBackstageSession()")).toBeLessThan(
      page.indexOf("await getAiUsageReport()")
    )
  })

  it("is read from the backstage pages and nowhere else", () => {
    const callers: string[] = []

    function walk(dir: string) {
      for (const entry of readdirSync(dir)) {
        const path = join(dir, entry)
        if (statSync(path).isDirectory()) {
          walk(path)
        } else if (/\.(ts|tsx)$/.test(entry) && readFileSync(path, "utf8").includes("getAiUsageReport(")) {
          callers.push(relative(ROOT, path))
        }
      }
    }

    walk(join(ROOT, "app"))
    walk(join(ROOT, "components"))

    // An API route or a dashboard page calling it would hand every account's
    // address to whoever passed that route's check.
    expect(callers).toEqual(["app/(en)/backstage/ai-usage/page.tsx"])
  })

  describe("the guard the page runs", () => {
    async function guardFor(user: { id: string; email: string } | null) {
      const { withAuth } = await import("@workos-inc/authkit-nextjs")
      vi.mocked(withAuth).mockResolvedValue({ user } as never)
      const { requireBackstageSession } = await import("@/lib/backstage/guard")
      return requireBackstageSession()
    }

    it("sends an anonymous visitor to log in", async () => {
      await expect(guardFor(null)).rejects.toThrow(/REDIRECT .*\/login/)
    })

    it("sends a signed-in DJ who isn't an admin to their dashboard", async () => {
      vi.stubEnv("BACKSTAGE_ADMIN_EMAILS", "admin@example.com")
      await expect(guardFor({ id: "w1", email: "dj@example.com" })).rejects.toThrow(
        /REDIRECT .*\/dashboard/
      )
      vi.unstubAllEnvs()
    })

    it("lets an admin through", async () => {
      vi.stubEnv("BACKSTAGE_ADMIN_EMAILS", "admin@example.com")
      await expect(guardFor({ id: "w2", email: "admin@example.com" })).resolves.toMatchObject({
        email: "admin@example.com",
      })
      vi.unstubAllEnvs()
    })
  })
})

describe("the cost proposal stays a proposal", () => {
  const doc = join(ROOT, "docs/proposals/costo-por-cuenta-ia.md")

  it("exists, and the panel points at it", () => {
    expect(existsSync(doc)).toBe(true)
    expect(JSON.stringify(AI_USAGE_PRECISION)).toContain("docs/proposals/costo-por-cuenta-ia.md")
  })

  it("is not a migration: smart_order_runs still has no profile and no tokens", () => {
    const migrations = readdirSync(join(ROOT, "supabase/migrations"))
      .filter((file) => file.endsWith(".sql"))
      .map((file) => readFileSync(join(ROOT, "supabase/migrations", file), "utf8"))
      .join("\n")

    // If this fails, the proposal was applied: move the panel (PRO+ stops
    // being unknowable), the RoPA and this test in the same change.
    expect(migrations).not.toMatch(/alter table[^;]*smart_order_runs[^;]*profile_id/i)
    expect(migrations).not.toMatch(/alter table[^;]*smart_order_runs[^;]*tokens/i)
  })
})
