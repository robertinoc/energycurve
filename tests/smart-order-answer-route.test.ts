import { beforeEach, describe, expect, it, vi } from "vitest"

/**
 * The route end to end, with the model scripted call by call: a valid answer,
 * a repairable one, an unusable one followed by a valid retry, two unusable
 * ones, and a refusal. Checks what the DJ gets, what is charged, how many
 * calls were made, and what is recorded (decision of 17/12/2026, PR 2 point 7).
 */

const TRACKS = 20
const answers: unknown[] = []
const calls: unknown[] = []
const recordSmartOrderRun = vi.fn(async (run: Record<string, unknown>) => void run)
const consumeQuota = vi.fn(async () => undefined)
const logInfo = vi.fn()

vi.mock("@workos-inc/authkit-nextjs", () => ({
  withAuth: async () => ({ user: { id: "workos-user-1", email: "dj@example.com" } }),
}))
vi.mock("@/services/profile-service", () => ({
  syncProfileFromWorkOSUser: async () => ({ id: "profile-1" }),
}))
vi.mock("@/services/playlist-service", () => ({
  // The id the request names, so each test misses the route's answer cache.
  getOwnedPlaylistWithTracks: async (_profileId: string, id: string) => ({
    id,
    genre: "techno",
    context: "main",
    target_shape: null,
    tracks: Array.from({ length: TRACKS }, (_, index) => ({
      id: `track-${index + 1}`,
      name: `Track ${index + 1}`,
      artist: `Artist ${index + 1}`,
      bpm: 128,
      musical_key: null,
      energy_score: null,
      position: index + 1,
    })),
  }),
}))
vi.mock("@/services/billing-service", () => ({
  getProfileBilling: async () => ({ plan: "pro", status: "active" }),
}))
vi.mock("@/services/usage-service", () => ({
  readQuota: async () => ({ allowed: true, used: 0, limit: 30 }),
  consumeQuota,
}))
vi.mock("@/services/rate-limit-service", () => ({
  consumeRateLimit: async () => ({ allowed: true, retryAfterMs: 0 }),
}))
vi.mock("@/services/smart-order-run-service", () => ({ recordSmartOrderRun }))
vi.mock("@/services/smart-order-cancel-service", () => ({
  consumeSmartOrderCancellation: async () => false,
}))
vi.mock("@/services/smart-order-alert-service", () => ({ alertOnStructuralFallback: vi.fn() }))
vi.mock("@/lib/observability/logger", () => ({ logError: vi.fn(), logInfo, logWarn: vi.fn() }))
vi.mock("@/lib/analytics/posthog-server", () => ({ captureServerEvent: vi.fn() }))
vi.mock("@/lib/engine/energy-score", () => ({
  resolveTrackEnergies: (tracks: unknown[]) =>
    tracks.map((_, index) => ({ score: 1 + (index % 10), source: "estimated", bpm: 128 })),
}))
vi.mock("@/lib/engine/analysis", () => ({
  analyzePlaylist: () => ({ targetCurve: Array.from({ length: TRACKS }, (_, i) => 1 + (i % 10)) }),
}))
vi.mock("@/lib/engine/reorder", () => ({
  optimizeOrder: () => ({ order: Array.from({ length: TRACKS }, (_, i) => i) }),
  REORDER_MAX_TRACKS: 80,
}))
vi.mock("@anthropic-ai/sdk", () => {
  class APIError extends Error {}
  class APIUserAbortError extends Error {}
  class Anthropic {
    messages = {
      stream: (params: unknown) => {
        calls.push(params)
        const next = answers.shift()
        return {
          on: () => {},
          finalMessage: async () =>
            next === "refusal"
              ? { stop_reason: "refusal", content: [] }
              : {
                  stop_reason: "end_turn",
                  content: [
                    { type: "text", text: typeof next === "string" ? next : JSON.stringify(next) },
                  ],
                },
        }
      },
    }
    static APIError = APIError
    static APIUserAbortError = APIUserAbortError
  }
  return { default: Anthropic }
})

const aliases = Array.from({ length: TRACKS }, (_, i) => String(TRACKS - i))
const answer = (order: string[]) => ({ order, rationale: "ok", breathers: [] })

async function order() {
  const { POST } = await import("@/app/api/playlists/[id]/smart-order/route")
  const response = await POST(new Request("https://energycurve.app/x", { method: "POST" }), {
    params: Promise.resolve({ id: `playlist-${Math.random()}` }),
  })
  const lines = (await response.text()).trim().split("\n").map((line) => JSON.parse(line))

  return lines.find((event) => event.type === "done") as {
    order: string[]
    source: string
    reason?: string
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  answers.length = 0
  calls.length = 0
  vi.stubEnv("ANTHROPIC_API_KEY", "test-key-not-real")
})

describe("an invalid AI answer", () => {
  it("uses a valid answer as is, in one call", async () => {
    answers.push(answer(aliases))

    const done = await order()

    expect(done.source).toBe("claude")
    expect(done.order[0]).toBe("track-20")
    expect(calls).toHaveLength(1)
    expect(recordSmartOrderRun).toHaveBeenCalledWith(
      expect.objectContaining({ source: "claude", attempts: 1, repaired: false, diagnosis: null })
    )
  })

  it("repairs one missing track and one repeat, without a second call", async () => {
    const slipped = [...aliases.slice(0, 18), aliases[0]]
    answers.push(answer(slipped))

    const done = await order()

    expect(done.source).toBe("claude")
    expect(new Set(done.order).size).toBe(TRACKS)
    expect(calls).toHaveLength(1)
    expect(consumeQuota).toHaveBeenCalledTimes(1)
    expect(recordSmartOrderRun).toHaveBeenCalledWith(
      expect.objectContaining({
        source: "claude",
        attempts: 1,
        repaired: true,
        diagnosis: { problem: "mismatch", missing: 2, unknown: 0, duplicated: 1 },
      })
    )
    expect(logInfo).toHaveBeenCalledWith(
      "smart_order.answer_repaired",
      expect.objectContaining({ missing: 2, duplicated: 1 })
    )
  })

  it("retries an answer that can't be repaired, once, and uses the retry", async () => {
    answers.push("{not json", answer(aliases))

    const done = await order()

    expect(done.source).toBe("claude")
    expect(calls).toHaveLength(2)
    expect(recordSmartOrderRun).toHaveBeenCalledWith(
      expect.objectContaining({
        source: "claude",
        attempts: 2,
        diagnosis: { problem: "unparsed", missing: null, unknown: null, duplicated: null },
      })
    )
  })

  it("falls back after two unusable answers, and charges nothing", async () => {
    answers.push(answer(aliases.slice(0, 5)), answer(aliases.slice(0, 5)))

    const done = await order()

    expect(done).toMatchObject({ source: "fallback", reason: "invalid_answer" })
    expect(calls).toHaveLength(2)
    expect(consumeQuota).not.toHaveBeenCalled()
    expect(recordSmartOrderRun).toHaveBeenCalledWith(
      expect.objectContaining({
        source: "fallback",
        reason: "invalid_answer",
        attempts: 2,
        diagnosis: { problem: "mismatch", missing: 15, unknown: 0, duplicated: 0 },
      })
    )
  })

  it("does not retry a refusal", async () => {
    answers.push("refusal", answer(aliases))

    const done = await order()

    expect(done).toMatchObject({ source: "fallback", reason: "refusal" })
    expect(calls).toHaveLength(1)
  })

  it("logs counts, never a track", async () => {
    answers.push(answer(aliases.slice(0, 5)), answer(aliases.slice(0, 5)))

    await order()

    const logged = JSON.stringify(logInfo.mock.calls)
    expect(logged).toContain("smart_order.invalid_answer")
    expect(logged).not.toMatch(/Track \d|Artist \d|track-\d/)
  })
})
