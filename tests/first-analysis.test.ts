import { afterEach, describe, expect, it, vi } from "vitest"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  afterImportHref,
  goesStraightToAnalysis,
  type FirstAnalysisInput,
} from "@/lib/playlists/first-analysis"

const first: FirstAnalysisInput = {
  trackCount: 10,
  genre: "techno",
  context: "main",
  analyses: 0,
  earlierImports: 0,
}

describe("where an import lands", () => {
  it("sends a first import of an account that never analysed to the analysis", () => {
    expect(goesStraightToAnalysis(first)).toBe(true)
    expect(afterImportHref("p1", true)).toBe("/dashboard/playlists/p1/analysis?imported=1")
    expect(afterImportHref("p1", false)).toBe("/dashboard/playlists/p1?imported=1")
  })

  it.each([
    ["fewer than two tracks", { trackCount: 1 }],
    ["no genre", { genre: null }],
    ["no context", { context: null }],
    ["a second import", { earlierImports: 1 }],
    ["an account that already analysed", { analyses: 1 }],
    ["analyses that could not be counted", { analyses: null }],
    ["imports that could not be counted", { earlierImports: null }],
  ])("leaves it on the set with %s", (_, patch) => {
    expect(goesStraightToAnalysis({ ...first, ...patch })).toBe(false)
  })

  it("never applies to a split import, which redirects on its own", () => {
    const actions = readFileSync(
      join(__dirname, "..", "app/(en)/dashboard/playlists/actions.ts"),
      "utf8"
    )
    const split = actions.slice(
      actions.indexOf("async function importAsSplitSets"),
      actions.indexOf("export interface AudioImportResult")
    )

    expect(split).toContain("/dashboard/playlists/split?ids=")
    expect(split).not.toContain("shouldAnalyzeImport")
  })
})

describe("the reads behind it", () => {
  afterEach(() => {
    vi.doUnmock("@/lib/supabase/server")
    vi.resetModules()
  })

  async function ask(result: { count: number | null; error: unknown }) {
    vi.resetModules()
    const chain: Record<string, unknown> = {
      then: (resolve: (value: unknown) => unknown) => resolve(result),
    }
    for (const method of ["select", "eq", "neq", "not"]) chain[method] = () => chain
    vi.doMock("@/lib/supabase/server", () => ({
      getSupabaseAdminClient: () => ({ from: () => chain }),
    }))
    const { shouldAnalyzeImport } = await import("@/services/first-analysis-service")

    return shouldAnalyzeImport("profile", { id: "p1", ...first })
  }

  it("says yes when both counts are zero", async () => {
    expect(await ask({ count: 0, error: null })).toBe(true)
  })

  it("says no, without throwing, when a read fails", async () => {
    expect(await ask({ count: null, error: { message: "boom" } })).toBe(false)
  })
})

describe("events and panels", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it("leaves automatic analyses out of the Analytics counts", async () => {
    vi.stubEnv("POSTHOG_PERSONAL_API_KEY", "test-key")
    vi.stubEnv("POSTHOG_PROJECT_ID", "1")
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ results: [] }) })
    vi.stubGlobal("fetch", fetchMock)
    const { getBackstageAnalyticsSummary } = await import("@/lib/backstage/posthog-reporting")

    await getBackstageAnalyticsSummary("7d")

    const queries = fetchMock.mock.calls.map(([, init]) => String(init.body)).join("\n")
    const counted = queries.match(/countIf\(event = 'analysis_completed'[^)]*\)?[^,]*/g) ?? []

    expect(counted.length).toBeGreaterThan(0)
    expect(counted.every((line) => line.includes("properties.auto"))).toBe(true)
  })
})
