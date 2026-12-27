import { readFileSync, readdirSync, statSync } from "node:fs"
import { join, relative } from "node:path"

import { beforeEach, describe, expect, it, vi } from "vitest"

/**
 * Every backstage page checks for an admin itself.
 *
 * A layout can't do it for them: Next renders the page whatever its layout
 * decides (`authentication.md`, «Layouts and auth checks»), so a redirect in
 * `app/(en)/backstage/layout.tsx` protects the shell and nothing else.
 */

const ROOT = join(__dirname, "..")
const BACKSTAGE = join(ROOT, "app/(en)/backstage")
const API = join(ROOT, "app/api/backstage")

const guard = vi.fn()
const read = vi.fn()

vi.mock("@/lib/backstage/guard", () => ({
  requireBackstageSession: () => guard(),
}))
vi.mock("@/services/backstage-service", () => ({
  getBackstageUsersSnapshot: () => read("users"),
  getRecentAnalyses: () => read("analyses"),
}))
vi.mock("@/services/account-deletion-service", () => ({
  listPendingDeletions: () => read("deletions"),
}))
vi.mock("@/services/admin-audit-service", () => ({
  getRecentAdminActions: () => read("actions"),
}))
vi.mock("@/services/privacy-request-service", () => ({
  listOpenPrivacyRequests: () => read("privacy"),
}))
vi.mock("@/services/smart-order-run-service", () => ({
  readRecentSmartOrderRuns: () => read("runs"),
}))
vi.mock("@/services/ai-usage-service", () => ({
  getAiUsageReport: () => read("ai-usage"),
}))
vi.mock("@/services/backstage-revenue-service", () => ({
  getRevenueData: () => read("revenue"),
}))
vi.mock("@/services/year-snapshot-service", () => ({
  getYearSnapshot: () => read("year"),
}))
vi.mock("@/lib/backstage/posthog-reporting", () => ({
  fetchToolUsage: () => read("tools"),
  fetchWallEvents: () => read("walls"),
  isPostHogReportingConfigured: () => false,
}))

function find(dir: string, name: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) return find(path, name)
    return entry === name ? [relative(ROOT, path)] : []
  })
}

/** What the default export does, without its signature. */
function firstStatement(source: string): string {
  const start = source.indexOf("export default async function")
  if (start === -1) return "not an async default export"

  return source.slice(source.indexOf(") {\n", start) + 4).trimStart().split("\n")[0]!
}

const pages = find(BACKSTAGE, "page.tsx")

const modules: Record<string, () => Promise<{ default: unknown }>> = {
  "app/(en)/backstage/page.tsx": () => import("@/app/(en)/backstage/page"),
  "app/(en)/backstage/revenue/page.tsx": () => import("@/app/(en)/backstage/revenue/page"),
  "app/(en)/backstage/origin/page.tsx": () => import("@/app/(en)/backstage/origin/page"),
  "app/(en)/backstage/audience/page.tsx": () => import("@/app/(en)/backstage/audience/page"),
  "app/(en)/backstage/operations/page.tsx": () =>
    import("@/app/(en)/backstage/operations/page"),
  "app/(en)/backstage/opportunities/page.tsx": () =>
    import("@/app/(en)/backstage/opportunities/page"),
  "app/(en)/backstage/ai-usage/page.tsx": () => import("@/app/(en)/backstage/ai-usage/page"),
  "app/(en)/backstage/analytics/page.tsx": () => import("@/app/(en)/backstage/analytics/page"),
  "app/(en)/backstage/audio-spike/page.tsx": () =>
    import("@/app/(en)/backstage/audio-spike/page"),
  "app/(en)/backstage/cue-spike/page.tsx": () => import("@/app/(en)/backstage/cue-spike/page"),
  "app/(en)/backstage/year-2026/page.tsx": () => import("@/app/(en)/backstage/year-2026/page"),
  "app/(en)/backstage/year/page.tsx": () => import("@/app/(en)/backstage/year/page"),
  "app/(en)/backstage/year/[year]/page.tsx": () =>
    import("@/app/(en)/backstage/year/[year]/page"),
  "app/(en)/backstage/year/[year]/report/page.tsx": () =>
    import("@/app/(en)/backstage/year/[year]/report/page"),
}

beforeEach(() => {
  guard.mockReset()
  read.mockReset()
})

describe("backstage pages", () => {
  it("are all listed here, so a new one can't skip the checks below", () => {
    expect([...pages].sort()).toEqual(Object.keys(modules).sort())
  })

  it.each(pages)("%s starts with the guard", (page) => {
    expect(firstStatement(readFileSync(join(ROOT, page), "utf8"))).toBe(
      "await requireBackstageSession()"
    )
  })

  it.each(pages)("%s reads nothing and renders nothing for a non-admin", async (page) => {
    guard.mockRejectedValue(new Error("REDIRECT /dashboard"))

    const { default: Page } = await modules[page]!()
    const render = Page as (props: unknown) => Promise<unknown>

    await expect(
      render({
        searchParams: Promise.resolve({}),
        params: Promise.resolve({ year: "2026" }),
      })
    ).rejects.toThrow(
      "REDIRECT /dashboard"
    )
    expect(read).not.toHaveBeenCalled()
  }, 30_000)
})

describe("backstage API routes", () => {
  it.each(find(API, "route.ts"))("%s checks for an admin in every handler", (route) => {
    const source = readFileSync(join(ROOT, route), "utf8")
    const handlers = source.match(/export async function (GET|POST|PUT|PATCH|DELETE)\b/g) ?? []
    const guards = source.match(/await getBackstageApiSession\(\)/g) ?? []

    expect(handlers.length).toBeGreaterThan(0)
    expect(guards).toHaveLength(handlers.length)
  })
})
