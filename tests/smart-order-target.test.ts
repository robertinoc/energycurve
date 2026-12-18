import { beforeEach, describe, expect, it, vi } from "vitest"

import { buildTargetCurve } from "@/lib/engine/target-curve"

/**
 * The AI ordering aims at the curve the DJ chose (decision of 18/12/2026,
 * pendientes row 58; docs/proposals/ia-forma-y-plantilla.md, items 3.1–3.5).
 *
 * Before, this file pinned the opposite: the AI was told the genre and context
 * curve, the fallback got an ungated shape and no template, and the cache
 * ignored the shape. Each test below is the applied version of one of those.
 */

const TRACKS = 12
const calls: Array<{ messages: Array<{ content: string }> }> = []
const answers: unknown[] = []
const playlist = {
  id: "playlist-fixed",
  genre: "techno" as const,
  context: "main" as const,
  target_shape: "landing" as string | null,
  target_template_id: "template-1" as string | null,
}
const billing: { plan: string; status: string } = { plan: "pro_plus", status: "active" }
const getCurveTemplate = vi.fn(async () => ({ id: "template-1", anchors: [[0, 9], [1, 3]] }))

const actualAnalysis = await vi.importActual<typeof import("@/lib/engine/analysis")>(
  "@/lib/engine/analysis"
)
const analyzePlaylist = vi.fn(actualAnalysis.analyzePlaylist)
const actualReorder = await vi.importActual<typeof import("@/lib/engine/reorder")>(
  "@/lib/engine/reorder"
)
const optimizeOrder = vi.fn(actualReorder.optimizeOrder)

vi.mock("@/lib/engine/analysis", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/engine/analysis")>()),
  analyzePlaylist: (...args: Parameters<typeof actualAnalysis.analyzePlaylist>) =>
    analyzePlaylist(...args),
}))
vi.mock("@/lib/engine/reorder", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/engine/reorder")>()),
  optimizeOrder: (...args: Parameters<typeof actualReorder.optimizeOrder>) =>
    optimizeOrder(...args),
}))
vi.mock("@workos-inc/authkit-nextjs", () => ({
  withAuth: async () => ({ user: { id: "workos-user-1", email: "dj@example.com" } }),
}))
vi.mock("@/services/profile-service", () => ({
  syncProfileFromWorkOSUser: async () => ({ id: "profile-1" }),
}))
vi.mock("@/services/curve-template-service", () => ({ getCurveTemplate }))
vi.mock("@/services/playlist-service", () => ({
  getOwnedPlaylistWithTracks: async () => ({
    ...playlist,
    tracks: Array.from({ length: TRACKS }, (_, index) => ({
      id: `track-${index + 1}`,
      name: `Track ${index + 1}`,
      artist: `Artist ${index + 1}`,
      bpm: 120 + index * 3,
      musical_key: null,
      energy_score: null,
      position: index + 1,
    })),
  }),
}))
vi.mock("@/services/billing-service", () => ({ getProfileBilling: async () => billing }))
vi.mock("@/services/usage-service", () => ({
  readQuota: async () => ({ allowed: true, used: 0, limit: 30 }),
  consumeQuota: vi.fn(async () => undefined),
}))
vi.mock("@/services/rate-limit-service", () => ({
  consumeRateLimit: async () => ({ allowed: true, retryAfterMs: 0 }),
}))
vi.mock("@/services/smart-order-run-service", () => ({ recordSmartOrderRun: vi.fn() }))
vi.mock("@/services/smart-order-cancel-service", () => ({
  consumeSmartOrderCancellation: async () => false,
}))
vi.mock("@/services/smart-order-alert-service", () => ({ alertOnStructuralFallback: vi.fn() }))
vi.mock("@/lib/observability/logger", () => ({ logError: vi.fn(), logInfo: vi.fn(), logWarn: vi.fn() }))
vi.mock("@/lib/analytics/posthog-server", () => ({ captureServerEvent: vi.fn() }))
vi.mock("@anthropic-ai/sdk", () => {
  class APIError extends Error {}
  class APIUserAbortError extends Error {}
  class Anthropic {
    messages = {
      stream: (params: { messages: Array<{ content: string }> }) => {
        calls.push(params)
        const next = answers.shift() ?? "refusal"
        return {
          on: () => {},
          finalMessage: async () =>
            next === "refusal"
              ? { stop_reason: "refusal", content: [] }
              : { stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(next) }] },
        }
      },
    }
    static APIError = APIError
    static APIUserAbortError = APIUserAbortError
  }
  return { default: Anthropic }
})

async function order(id = `playlist-${Math.random()}`) {
  playlist.id = id
  const { POST } = await import("@/app/api/playlists/[id]/smart-order/route")
  const response = await POST(new Request("https://energycurve.app/x", { method: "POST" }), {
    params: Promise.resolve({ id }),
  })
  return (await response.text()).trim().split("\n").map((line) => JSON.parse(line))
}

const sentIdealCurve = () => JSON.parse(calls[0].messages[0].content).ideal_curve as number[]

beforeEach(() => {
  vi.clearAllMocks()
  calls.length = 0
  answers.length = 0
  playlist.target_shape = "landing"
  playlist.target_template_id = "template-1"
  billing.plan = "pro_plus"
  vi.stubEnv("ANTHROPIC_API_KEY", "test-key-not-real")
})

const TEMPLATE = [
  [0, 9],
  [1, 3],
] as const

describe("the AI is told the DJ's curve", () => {
  it("a PRO+ template wins over the shape, as in the analysis", async () => {
    await order()

    expect(getCurveTemplate).toHaveBeenCalledWith("profile-1", "template-1")
    const input = analyzePlaylist.mock.calls[0][0]
    expect(input.targetShape).toBe("landing")
    expect(input.targetAnchors).toEqual(TEMPLATE)
    expect(sentIdealCurve()).toEqual(
      buildTargetCurve(TRACKS, "main", "techno", "landing", TEMPLATE)
    )
  })

  it("a PRO shape: the landing curve, and no template read", async () => {
    billing.plan = "pro"
    await order()

    expect(getCurveTemplate).not.toHaveBeenCalled()
    expect(sentIdealCurve()).toEqual(buildTargetCurve(TRACKS, "main", "techno", "landing"))
    expect(sentIdealCurve()).not.toEqual(buildTargetCurve(TRACKS, "main", "techno"))
  })

  it("FREE: the genre and context curve, as in its analysis", async () => {
    billing.plan = "free"
    await order()

    expect(getCurveTemplate).not.toHaveBeenCalled()
    expect(sentIdealCurve()).toEqual(buildTargetCurve(TRACKS, "main", "techno"))
  })

  it("no shape and no template: the same curve as before", async () => {
    playlist.target_shape = null
    playlist.target_template_id = null
    await order()

    expect(sentIdealCurve()).toEqual(buildTargetCurve(TRACKS, "main", "techno"))
  })
})

describe("rule 4 follows the curve's end (row 59)", () => {
  const system = () => (calls[0] as unknown as { system: string }).system

  it("asks to end where the ideal curve ends, not always on a high closer", async () => {
    await order()

    expect(system()).toContain("4) end where the ideal curve ends (a strong, high-energy closer when it ends high);")
    expect(system()).not.toContain("end on a strong, high-energy closer")
  })

  it("the note beside the result says the same, in both languages", async () => {
    const { ANALYSIS_UI } = await import("@/lib/content/analysis-copy")
    const note = ANALYSIS_UI.smartPrioritiesNote

    expect(note.en).toContain("an ending where the curve ends")
    expect(note.es).toContain("un cierre donde termina la curva")
    expect(note.en + note.es).not.toMatch(/strong closer|cierre fuerte/)
  })

  it("a landing curve does end low, so the two orders no longer contradict", async () => {
    playlist.target_template_id = null
    billing.plan = "pro"
    await order()

    const curve = sentIdealCurve()
    expect(curve[curve.length - 1]).toBeLessThan(Math.max(...curve))
  })
})

describe("the fallback aims at the same curve", () => {
  it("passes the shape and the template to the optimizer", async () => {
    // A refusal is not retried: straight to the heuristic.
    await order()

    const [, , , shape, anchors] = optimizeOrder.mock.calls[0]
    expect(shape).toBe("landing")
    expect(anchors).toEqual(TEMPLATE)
  })

  it("gates the shape: FREE gets neither", async () => {
    billing.plan = "free"
    await order()

    const [, , , shape, anchors] = optimizeOrder.mock.calls[0]
    expect(shape).toBeNull()
    expect(anchors).toBeNull()
  })
})

describe("the answer cache follows the curve", () => {
  const ids = Array.from({ length: TRACKS }, (_, i) => String(i + 1))

  it("asks again when the shape changes", async () => {
    billing.plan = "pro"
    playlist.target_template_id = null
    answers.push({ order: ids, rationale: "ok", breathers: [] })
    answers.push({ order: ids, rationale: "ok", breathers: [] })
    await order("playlist-cache-shape")
    expect(calls).toHaveLength(1)

    playlist.target_shape = "warm_up"
    await order("playlist-cache-shape")

    expect(calls).toHaveLength(2)
  })

  it("answers from memory when nothing about the curve changed", async () => {
    billing.plan = "pro"
    playlist.target_template_id = null
    answers.push({ order: ids, rationale: "ok", breathers: [] })
    await order("playlist-cache-same")
    const second = await order("playlist-cache-same")

    expect(calls).toHaveLength(1)
    expect(second.find((event) => event.type === "done")?.source).toBe("claude")
  })

  it("asks again when the template's points change", async () => {
    answers.push({ order: ids, rationale: "ok", breathers: [] })
    answers.push({ order: ids, rationale: "ok", breathers: [] })
    await order("playlist-cache-template")
    getCurveTemplate.mockResolvedValueOnce({ id: "template-1", anchors: [[0, 9], [1, 6]] })
    await order("playlist-cache-template")

    expect(calls).toHaveLength(2)
  })
})
