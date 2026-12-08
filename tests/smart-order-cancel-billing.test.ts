import { beforeEach, describe, expect, it, vi } from "vitest"

/**
 * The billing half of the DJ's "Cancel" (ESPERA.4 / A1).
 *
 * The in-process abort in lib/smart-order/run.ts stops a run and skips quota
 * when the fetch abort reaches the route. On Vercel it does not, so the function
 * runs to the end, the model finishes, and `afterResult` used to charge the
 * allowance and record the run for an order nobody received — the 02/12 finding
 * that a cancelled order still spent the FREE and PRO quota.
 *
 * The fix: Cancel also POSTs the run id to the cancel route, which leaves a
 * durable marker; `afterResult` reads it (consumeSmartOrderCancellation) right
 * before charging and, when present, skips both the quota and the backstage
 * record. These tests drive the real route with a stubbed model so the result
 * is a genuine "claude" order, and assert the charge happens iff the run was not
 * cancelled — for both FREE and PRO.
 */

process.env.ANTHROPIC_API_KEY = "test-key"

const user = vi.fn<() => { id: string; email: string } | null>(() => ({
  id: "workos-user-1",
  email: "dj@example.com",
}))
const getOwnedPlaylistWithTracks = vi.fn()
const readQuota = vi.fn(async () => ({ allowed: true, used: 0, limit: 3 }))
const getProfileBilling = vi.fn<
  () => Promise<{ plan: string; status: string | null }>
>(async () => ({ plan: "pro", status: "active" }))
const consumeQuota = vi.fn(async () => undefined)
const recordSmartOrderRun = vi.fn(async () => undefined)
const consumeSmartOrderCancellation = vi.fn(async () => false)
const consumeRateLimit = vi.fn(async () => ({ allowed: true, retryAfterMs: 0 }))

vi.mock("@workos-inc/authkit-nextjs", () => ({
  withAuth: async () => ({ user: user() }),
}))
vi.mock("@/services/profile-service", () => ({
  syncProfileFromWorkOSUser: async () => ({ id: "profile-1", suspended_at: null }),
}))
vi.mock("@/services/playlist-service", () => ({ getOwnedPlaylistWithTracks }))
vi.mock("@/services/billing-service", () => ({ getProfileBilling }))
vi.mock("@/services/usage-service", () => ({ readQuota, consumeQuota }))
vi.mock("@/services/smart-order-run-service", () => ({ recordSmartOrderRun }))
vi.mock("@/services/smart-order-cancel-service", () => ({
  consumeSmartOrderCancellation,
}))
vi.mock("@/services/rate-limit-service", () => ({ consumeRateLimit }))
vi.mock("@/lib/analytics/posthog-server", () => ({ captureServerEvent: vi.fn() }))
vi.mock("@/lib/observability/logger", () => ({
  logError: vi.fn(),
  logInfo: vi.fn(),
  logWarn: vi.fn(),
}))

// The engine is controlled here: this file is about the cancellation gate, not
// scoring. Two tracks, a flat target curve, and a heuristic that is never
// reached on the "claude" path below.
vi.mock("@/lib/engine/energy-score", () => ({
  resolveTrackEnergies: (tracks: unknown[]) =>
    tracks.map(() => ({ score: 5, source: "estimated", bpm: 128 })),
}))
vi.mock("@/lib/engine/analysis", () => ({
  analyzePlaylist: () => ({ targetCurve: [5, 5] }),
}))
vi.mock("@/lib/engine/reorder", () => ({
  optimizeOrder: () => ({ order: [0, 1] }),
  REORDER_MAX_TRACKS: 80,
}))

// A model that always answers with a valid two-track order, so the route's own
// claudeOrder yields source "claude" without a network call. The aliases "1"
// and "2" are the 1-based positions the route sends in place of real ids.
class APIError extends Error {}
class APIUserAbortError extends Error {}
vi.mock("@anthropic-ai/sdk", () => {
  class Anthropic {
    messages = {
      stream: () => ({
        on: () => {},
        finalMessage: async () => ({
          stop_reason: "end_turn",
          content: [
            {
              type: "text",
              text: JSON.stringify({
                order: ["1", "2"],
                rationale: "ok",
                breathers: [],
              }),
            },
          ],
          usage: { output_tokens: 10 },
        }),
      }),
    }
    static APIError = APIError
    static APIUserAbortError = APIUserAbortError
  }
  return { default: Anthropic }
})

const { POST } = await import("@/app/api/playlists/[id]/smart-order/route")

/** Distinct ids per test: the route caches a claude order by track shape. */
function playlistOf(id: string) {
  return {
    id,
    genre: "techno",
    context: "main",
    target_shape: null,
    tracks: [
      { id: `${id}-a`, name: "A", artist: "X", bpm: 128, musical_key: null, position: 1 },
      { id: `${id}-b`, name: "B", artist: "Y", bpm: 130, musical_key: null, position: 2 },
    ],
  }
}

/** Runs the route to completion by draining the NDJSON stream. */
async function drive(id: string) {
  const response = await POST(
    new Request("https://energycurve.app/x", { method: "POST" }),
    { params: Promise.resolve({ id }) }
  )
  // Reading the body to the end waits for the stream's `start` — and so
  // `afterResult` — to finish before we assert on the spies.
  await response.text()
  return response
}

beforeEach(() => {
  vi.clearAllMocks()
  user.mockReturnValue({ id: "workos-user-1", email: "dj@example.com" })
  readQuota.mockResolvedValue({ allowed: true, used: 0, limit: 3 })
  getProfileBilling.mockResolvedValue({ plan: "pro", status: "active" })
  consumeSmartOrderCancellation.mockResolvedValue(false)
})

describe("a cancelled smart ordering is not billed", () => {
  it("PRO: a completed AI order spends one and is recorded", async () => {
    getOwnedPlaylistWithTracks.mockResolvedValue(playlistOf("done-pro"))

    await drive("done-pro")

    expect(consumeSmartOrderCancellation).toHaveBeenCalledTimes(1)
    expect(consumeQuota).toHaveBeenCalledTimes(1)
    expect(recordSmartOrderRun).toHaveBeenCalledTimes(1)
  })

  it("PRO: a cancelled AI order spends nothing and is not recorded", async () => {
    getOwnedPlaylistWithTracks.mockResolvedValue(playlistOf("cancel-pro"))
    consumeSmartOrderCancellation.mockResolvedValue(true)

    await drive("cancel-pro")

    expect(consumeQuota).not.toHaveBeenCalled()
    expect(recordSmartOrderRun).not.toHaveBeenCalled()
  })

  it("FREE: a completed AI order spends one and is recorded", async () => {
    getProfileBilling.mockResolvedValue({ plan: "free", status: null })
    readQuota.mockResolvedValue({ allowed: true, used: 0, limit: 1 })
    getOwnedPlaylistWithTracks.mockResolvedValue(playlistOf("done-free"))

    await drive("done-free")

    expect(consumeQuota).toHaveBeenCalledTimes(1)
    expect(recordSmartOrderRun).toHaveBeenCalledTimes(1)
  })

  it("FREE: a cancelled AI order spends nothing and is not recorded", async () => {
    getProfileBilling.mockResolvedValue({ plan: "free", status: null })
    readQuota.mockResolvedValue({ allowed: true, used: 0, limit: 1 })
    getOwnedPlaylistWithTracks.mockResolvedValue(playlistOf("cancel-free"))
    consumeSmartOrderCancellation.mockResolvedValue(true)

    await drive("cancel-free")

    expect(consumeQuota).not.toHaveBeenCalled()
    expect(recordSmartOrderRun).not.toHaveBeenCalled()
  })
})
