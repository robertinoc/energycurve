import { readFileSync } from "node:fs"
import { join } from "node:path"

import { beforeEach, describe, expect, it, vi } from "vitest"

/**
 * The public site's six events: sent only after a yes, and the same six the
 * document tells Robertino to look for in PostHog.
 */

const posthog = {
  init: vi.fn(),
  capture: vi.fn(),
  reset: vi.fn(),
  opt_out_capturing: vi.fn(),
  opt_in_capturing: vi.fn(),
}

vi.mock("posthog-js", () => ({ default: posthog }))

let consentState: "unset" | "granted" | "denied" = "granted"

vi.mock("@/lib/privacy/consent", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/privacy/consent")>()

  return { ...actual, readConsent: () => consentState }
})

// Before the import: without a key nothing can be sent, and every "is not sent"
// below would pass for the wrong reason.
process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_key"

const { applyConsentToAnalytics, __resetAnalyticsForTests } = await import(
  "@/components/analytics/analytics-runtime"
)
const { capturePublicSiteEvent, planKey } = await import("@/lib/analytics/public-site-events")
const { isSeen } = await import("@/components/marketing/use-section-views")
const { getSiteCopy } = await import("@/lib/content/site-copy")

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8")

beforeEach(() => {
  vi.clearAllMocks()
  consentState = "granted"
  __resetAnalyticsForTests()
})

describe("the public site's events", () => {
  it("go out after a yes", async () => {
    await applyConsentToAnalytics("granted")

    expect(capturePublicSiteEvent("hero_tool_used", { locale: "es", method: "dropped" })).toBe(true)
    expect(posthog.capture).toHaveBeenCalledExactlyOnceWith(
      "hero_tool_used",
      { locale: "es", method: "dropped" },
      expect.anything()
    )
  })

  it.each(["unset", "denied"] as const)("stay home when the answer is %s", async (state) => {
    await applyConsentToAnalytics("granted")
    consentState = state

    expect(capturePublicSiteEvent("hero_click", { locale: "en", button: "signup" })).toBe(false)
    expect(posthog.capture).not.toHaveBeenCalled()
  })

  it("name the plans the way the server's events do", () => {
    expect(getSiteCopy("en").pricing.plans.map((plan) => planKey(plan.id))).toEqual([
      "free",
      "pro",
      "pro_plus",
    ])
  })

  it("give every question an id that is unique and the same in both languages", () => {
    const ids = (locale: "en" | "es") => {
      const copy = getSiteCopy(locale)
      return [copy.faq.items, copy.pricing.questions].map((list) => list.map((item) => item.id))
    }

    expect(ids("en")).toEqual(ids("es"))
    for (const list of ids("en")) {
      expect(new Set(list).size).toBe(list.length)
      for (const id of list) expect(id).toMatch(/^[a-z0-9-]+$/)
    }
  })
})

describe("what counts as having seen a section", () => {
  const entry = (ratio: number, height: number) => ({
    isIntersecting: ratio > 0,
    intersectionRatio: ratio,
    intersectionRect: { height },
    rootBounds: { height: 800 },
  })

  it.each([
    ["half of a short one", 0.5, 100, true],
    ["a slice of a very tall one that fills the screen", 0.1, 400, true],
    ["just the edge", 0.1, 60, false],
    ["nothing", 0, 0, false],
  ])("%s", (_, ratio, height, seen) => {
    expect(isSeen(entry(ratio, height))).toBe(seen)
  })
})

describe("the list in docs/analytics", () => {
  const source = read("lib/analytics/public-site-events.ts")
  const types = source.slice(source.indexOf("interface PublicSiteEvents"), source.indexOf("\n}\n"))
  const emitted = [...types.matchAll(/^ {2}([a-z_]+): \{/gm)].map((match) => match[1])
  const doc = read("docs/analytics/eventos-sitio-publico.md")

  it("has the events the code emits, no more and no less", () => {
    const listed = [...doc.matchAll(/^\| `([a-z_]+)` \|/gm)].map((match) => match[1])

    expect(emitted).toHaveLength(6)
    expect(listed.sort()).toEqual([...emitted].sort())
  })

  it("is in the record of processing too", () => {
    const ropa = read("docs/compliance/ropa.md")

    for (const name of emitted) expect(ropa, name).toContain(`\`${name}\``)
  })

  it("asks Robertino to mark only events that exist", () => {
    const row = read("docs/pendientes-robertino.md")
      .split("\n")
      .find((line) => line.includes("feat/medicion-sitio-publico"))

    expect(row, "the PostHog row").toBeTruthy()
    const asked = [...row!.split("y armar")[0].matchAll(/`([a-z_]+)`/g)].map((match) => match[1])
    expect(asked.length).toBeGreaterThan(0)
    for (const name of asked) expect(emitted).toContain(name)
  })
})
