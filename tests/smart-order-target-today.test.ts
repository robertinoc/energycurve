import { beforeEach, describe, expect, it, vi } from "vitest"

import { buildTargetCurve } from "@/lib/engine/target-curve"

/**
 * What the AI ordering does today with the DJ's declared shape and saved
 * template, pinned so `docs/proposals/ia-forma-y-plantilla.md` can't drift
 * from the code. Every expectation here is a claim the proposal makes about
 * the current route. If the proposal is applied, these flip on purpose: rewrite
 * them as the new behaviour, and update the proposal (or mark it applied) in
 * the same change.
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
const billing = { plan: "pro_plus", status: "active" }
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

describe("today, the AI is told the derived curve", () => {
  it("analyzes the set with no shape and no template", async () => {
    await order()

    const input = analyzePlaylist.mock.calls[0][0]
    expect(input.targetShape ?? null).toBeNull()
    expect(input.targetAnchors ?? null).toBeNull()
  })

  it("sends the genre and context curve as ideal_curve, not the landing one", async () => {
    await order()

    expect(sentIdealCurve()).toEqual(buildTargetCurve(TRACKS, "main", "techno"))
    expect(sentIdealCurve()).not.toEqual(buildTargetCurve(TRACKS, "main", "techno", "landing"))
  })

  it("never reads the saved template", async () => {
    await order()

    expect(getCurveTemplate).not.toHaveBeenCalled()
  })
})

describe("today, the fallback aims at the shape but not the template", () => {
  it("passes the shape and no anchors to the optimizer", async () => {
    // A refusal is not retried: straight to the heuristic.
    await order()

    const [, , , shape, anchors] = optimizeOrder.mock.calls[0]
    expect(shape).toBe("landing")
    expect(anchors ?? null).toBeNull()
  })

  it("does so on FREE too: the shape is not gated in this route", async () => {
    billing.plan = "free"
    await order()

    expect(optimizeOrder.mock.calls[0][3]).toBe("landing")
  })
})

describe("today, the answer cache ignores the shape", () => {
  it("answers a changed shape with the order made for the old one", async () => {
    const ids = Array.from({ length: TRACKS }, (_, i) => String(i + 1))
    answers.push({ order: ids, rationale: "ok", breathers: [] })
    await order("playlist-cache")
    expect(calls).toHaveLength(1)

    playlist.target_shape = "warm_up"
    const second = await order("playlist-cache")

    expect(calls).toHaveLength(1)
    expect(second.find((event) => event.type === "done")?.source).toBe("claude")
  })
})
