import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { smartOrderThinking, THINKING_OFF_MODELS } from "@/lib/smart-order/thinking"

/**
 * Smart ordering runs with thinking off (decision of 02/12/2026). With it on,
 * the same 43-track set took 8 s or 93 s depending on whether the model chose
 * to reason. This fails if the request the route actually sends to the model
 * goes out with thinking on again — the default when the field is absent.
 *
 * The route is driven end to end with the SDK's client swapped for one that
 * records the request and answers with a valid order, so no network is used.
 */

const sent: Array<Record<string, unknown>> = []
// The route caches answers by playlist and tracks, so each test orders a
// different playlist to make sure the model is actually called.
let playlistId = "playlist-a"

vi.mock("@anthropic-ai/sdk", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@anthropic-ai/sdk")>()
  const Real = actual.default

  class RecordingClient extends Real {
    constructor() {
      super({ apiKey: "test-key" })
    }
    messages = {
      stream: (params: Record<string, unknown>) => {
        sent.push(params)
        const order = (
          JSON.parse(
            (params.messages as Array<{ content: string }>)[0].content
          ) as { tracks: Array<{ id: string }> }
        ).tracks.map((track) => track.id)
        return {
          on: () => undefined,
          finalMessage: async () => ({
            stop_reason: "end_turn",
            content: [
              {
                type: "text",
                text: JSON.stringify({ order, rationale: "ok", breathers: [] }),
              },
            ],
          }),
        }
      },
    } as unknown as InstanceType<typeof Real>["messages"]
  }

  return { ...actual, default: RecordingClient }
})

vi.mock("@workos-inc/authkit-nextjs", () => ({
  withAuth: async () => ({ user: { id: "workos-user-1", email: "dj@example.com" } }),
}))
vi.mock("@/services/profile-service", () => ({
  syncProfileFromWorkOSUser: async () => ({ id: "profile-1" }),
}))
vi.mock("@/services/playlist-service", () => ({
  getOwnedPlaylistWithTracks: async () => ({
    id: playlistId,
    genre: "techno",
    context: "main",
    tracks: Array.from({ length: 6 }, (_, index) => ({
      id: `track-${index}`,
      name: `Track ${index}`,
      artist: `Artist ${index}`,
      bpm: 128 + index,
      energy_score: 5 + (index % 3),
      position: index + 1,
    })),
  }),
}))
vi.mock("@/services/billing-service", () => ({
  getProfileBilling: async () => ({ plan: "pro", status: "active" }),
}))
vi.mock("@/services/usage-service", () => ({
  readQuota: async () => ({ allowed: true, used: 0, limit: 3 }),
  consumeQuota: async () => undefined,
}))
vi.mock("@/services/rate-limit-service", () => ({
  consumeRateLimit: async () => ({ allowed: true, retryAfterMs: 0 }),
}))
vi.mock("@/services/smart-order-run-service", () => ({
  recordSmartOrderRun: async () => undefined,
}))
vi.mock("@/lib/observability/logger", () => ({
  logError: vi.fn(),
  logInfo: vi.fn(),
  logWarn: vi.fn(),
}))
vi.mock("@/lib/analytics/posthog-server", () => ({ captureServerEvent: vi.fn() }))

beforeEach(() => {
  sent.length = 0
  vi.stubEnv("ANTHROPIC_API_KEY", "test-key")
  vi.stubEnv("SMART_ORDER_MODEL", "")
})

afterEach(() => {
  vi.unstubAllEnvs()
})

async function order() {
  const { POST } = await import("@/app/api/playlists/[id]/smart-order/route")
  const response = await POST(new Request("https://energycurve.app/x", { method: "POST" }), {
    params: Promise.resolve({ id: "playlist-thinking" }),
  })
  return response.text()
}

describe("the model request", () => {
  it("goes out with thinking off, on the default model", async () => {
    const body = await order()

    expect(body).toContain('"source":"claude"')
    expect(sent).toHaveLength(1)
    expect(sent[0].model).toBe("claude-opus-5")
    expect(sent[0].thinking).toEqual({ type: "disabled" })
    // The rest of the measured configuration stays as it was.
    expect(sent[0].output_config).toMatchObject({ effort: "low" })
    expect(sent[0].max_tokens).toBe(64000)
  })

  it("leaves the field out for a model that would reject it", async () => {
    // Opus 5.5 answers `disabled` with a 400 at every effort: sending it would
    // turn every ordering into a fallback.
    vi.stubEnv("SMART_ORDER_MODEL", "claude-opus-5-5")
    playlistId = "playlist-b"

    await order()

    expect(sent[0].model).toBe("claude-opus-5-5")
    expect(sent[0]).not.toHaveProperty("thinking")
  })
})

describe("which models get thinking off", () => {
  it("includes the default model", () => {
    expect(THINKING_OFF_MODELS.has("claude-opus-5")).toBe(true)
    expect(smartOrderThinking("claude-opus-5")).toEqual({ thinking: { type: "disabled" } })
    expect(smartOrderThinking("claude-sonnet-5-5")).toEqual({})
  })
})
