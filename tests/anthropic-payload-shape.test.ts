import { readFileSync } from "node:fs"
import { join } from "node:path"

import { beforeAll, describe, expect, it, vi } from "vitest"

/**
 * Exactly what leaves for Anthropic when a DJ asks for a smart ordering.
 *
 * The published privacy policy, the subprocessor page and the RoPA (T9) each
 * describe this payload in words. Words drift; this test reads the real request
 * the route builds — through the real route, with the SDK replaced by a spy, so
 * no network call is made — and pins its shape:
 *
 * - the top-level request fields, the SDK client options and the user message
 *   are compared against exact key lists, so a new field fails here first;
 * - every field that does go out must be named in the audit table of
 *   `docs/compliance/auditoria-flujos-anthropic-sentry-2026-12.md`, so the
 *   document cannot fall behind the code without a red test;
 * - the playlist fixture is loaded with every personal or identifying column
 *   the row really has (set name, venue, description, the Traktor path with a
 *   user's home folder, track comments, uuids, the profile and the email), and
 *   none of them may appear anywhere in what is sent.
 *
 * Adding a field is allowed. Adding it without updating the audit, the RoPA
 * (T9) and — if it is personal data — proposing the policy change, is not.
 */

process.env.ANTHROPIC_API_KEY = "test-key"
delete process.env.SMART_ORDER_MODEL

const streamCalls: { params: Record<string, unknown>; options: Record<string, unknown> }[] = []
const clientOptions: Record<string, unknown>[] = []

const PROFILE_ID = "6f1c2b9e-0000-4000-8000-profile00001"
const WORKOS_ID = "user_01JWORKOSIDENTIFIER"
const EMAIL = "juana.perez@example.com"
const PLAYLIST_ID = "9a8b7c6d-0000-4000-8000-playlist0001"
const TRACK_IDS = [
  "11111111-0000-4000-8000-track0000001",
  "22222222-0000-4000-8000-track0000002",
  "33333333-0000-4000-8000-track0000003",
]

vi.mock("@workos-inc/authkit-nextjs", () => ({
  withAuth: async () => ({
    user: { id: WORKOS_ID, email: EMAIL, firstName: "Juana", lastName: "Pérez" },
  }),
}))
vi.mock("@/services/profile-service", () => ({
  syncProfileFromWorkOSUser: async () => ({
    id: PROFILE_ID,
    email: EMAIL,
    suspended_at: null,
  }),
}))
vi.mock("@/services/playlist-service", () => ({
  getOwnedPlaylistWithTracks: async () => ({
    id: PLAYLIST_ID,
    profile_id: PROFILE_ID,
    name: "Casamiento de Juana en Palermo",
    description: "Set privado, no compartir",
    venue: "Club Secreto Palermo",
    slot_start_minutes: 1380,
    slot_end_minutes: 120,
    genre: "techno",
    context: "main",
    target_shape: null,
    import_source: "traktor",
    source_header: "<HEAD COMPANY=\"www.native-instruments.com\" PROGRAM=\"Traktor\"/>",
    tracks: TRACK_IDS.map((id, index) => ({
      id,
      playlist_id: PLAYLIST_ID,
      name: `Tema ${index + 1}`,
      artist: `Artista ${index + 1}`,
      bpm: 126 + index,
      musical_key: ["8A", "9A", null][index],
      genre: "Techno",
      comment: "regalo de mi ex, no pasar",
      duration_seconds: 360,
      position: index + 1,
      source_uri: `Macintosh HD/:Users/:juanaperez/:Music/:t${index}.mp3`,
      source_payload: { LOCATION: { DIR: "/:Users/:juanaperez/:Music/:" } },
    })),
  }),
}))
vi.mock("@/services/billing-service", () => ({
  getProfileBilling: async () => ({ plan: "pro", status: "active" }),
}))
vi.mock("@/services/usage-service", () => ({
  readQuota: async () => ({ allowed: true, used: 0, limit: 30 }),
  consumeQuota: async () => undefined,
}))
vi.mock("@/services/smart-order-run-service", () => ({
  recordSmartOrderRun: async () => undefined,
}))
vi.mock("@/services/smart-order-cancel-service", () => ({
  consumeSmartOrderCancellation: async () => false,
}))
vi.mock("@/services/rate-limit-service", () => ({
  consumeRateLimit: async () => ({ allowed: true, retryAfterMs: 0 }),
}))
vi.mock("@/lib/analytics/posthog-server", () => ({ captureServerEvent: vi.fn() }))
vi.mock("@/lib/observability/logger", () => ({
  logError: vi.fn(),
  logInfo: vi.fn(),
  logWarn: vi.fn(),
}))

// Deterministic engine: this file is about the payload, not scoring.
vi.mock("@/lib/engine/energy-score", () => ({
  resolveTrackEnergies: (tracks: unknown[]) =>
    tracks.map((_, index) => ({ score: 4 + index, source: "estimated", bpm: 128 })),
}))
vi.mock("@/lib/engine/analysis", () => ({
  analyzePlaylist: () => ({ targetCurve: [4, 6, 8] }),
}))
vi.mock("@/lib/engine/reorder", () => ({
  optimizeOrder: () => ({ order: [0, 1, 2] }),
  REORDER_MAX_TRACKS: 80,
}))

vi.mock("@anthropic-ai/sdk", () => {
  class APIError extends Error {}
  class APIUserAbortError extends Error {}
  class Anthropic {
    constructor(options: Record<string, unknown> = {}) {
      clientOptions.push(options)
    }
    messages = {
      stream: (params: Record<string, unknown>, options: Record<string, unknown>) => {
        streamCalls.push({ params, options })
        return {
          on: () => {},
          finalMessage: async () => ({
            stop_reason: "end_turn",
            content: [
              {
                type: "text",
                text: JSON.stringify({ order: ["1", "2", "3"], rationale: "ok", breathers: [] }),
              },
            ],
            usage: { output_tokens: 10 },
          }),
        }
      },
    }
    static APIError = APIError
    static APIUserAbortError = APIUserAbortError
  }
  return { default: Anthropic }
})

const AUDIT = readFileSync(
  join(process.cwd(), "docs/compliance/auditoria-flujos-anthropic-sentry-2026-12.md"),
  "utf8"
)

let params: Record<string, unknown>
let options: Record<string, unknown>
let userContent: Record<string, unknown>
let serialized: string

beforeAll(async () => {
  const { POST } = await import("@/app/api/playlists/[id]/smart-order/route")
  const response = await POST(new Request("https://energycurve.app/x", { method: "POST" }), {
    params: Promise.resolve({ id: PLAYLIST_ID }),
  })
  await response.text()

  expect(streamCalls).toHaveLength(1)
  params = streamCalls[0].params
  options = streamCalls[0].options
  serialized = JSON.stringify(params)

  const messages = params.messages as { role: string; content: string }[]
  userContent = JSON.parse(messages[0].content) as Record<string, unknown>
})

describe("the request sent to Anthropic for a smart ordering", () => {
  it("has exactly these top-level fields — no `metadata.user_id`, no tools", () => {
    expect(Object.keys(params).sort()).toEqual(
      ["max_tokens", "messages", "model", "output_config", "system", "thinking"].sort()
    )
    expect(params).not.toHaveProperty("metadata")
  })

  it("builds the client with no identifying default headers", () => {
    expect(clientOptions).toEqual([{ maxRetries: 0 }])
    expect(Object.keys(options).sort()).toEqual(["signal", "timeout"])
  })

  it("sends one user message, and its JSON has exactly these fields", () => {
    const messages = params.messages as { role: string }[]
    expect(messages).toHaveLength(1)
    expect(messages[0].role).toBe("user")
    expect(Object.keys(userContent).sort()).toEqual(
      ["context", "genre", "ideal_curve", "tracks"].sort()
    )
  })

  it("sends genre and context as display labels, and the curve as numbers", () => {
    expect(userContent.genre).toBe("Techno")
    expect(userContent.context).toBe("main time")
    expect(userContent.ideal_curve).toEqual([4, 6, 8])
  })

  it("sends each track with exactly these fields, named by position, not by uuid", () => {
    const tracks = userContent.tracks as Record<string, unknown>[]
    expect(tracks).toHaveLength(3)

    for (const [index, track] of tracks.entries()) {
      expect(Object.keys(track).sort()).toEqual(
        ["artist", "bpm", "energy", "id", "key", "title"].sort()
      )
      expect(track.id).toBe(String(index + 1))
    }

    expect(tracks[0]).toEqual({
      id: "1",
      title: "Tema 1",
      artist: "Artista 1",
      bpm: 126,
      key: "8A",
      energy: 4,
    })
    // A track without a key goes as null, not omitted and not guessed.
    expect(tracks[2].key).toBeNull()
  })

  it.each([
    ["the profile id", PROFILE_ID],
    ["the WorkOS user id", WORKOS_ID],
    ["the email", EMAIL],
    ["the email's domain", "example.com"],
    ["the user's name", "Juana"],
    ["the playlist uuid", PLAYLIST_ID],
    ["a track uuid", TRACK_IDS[0]],
    ["the set name", "Casamiento"],
    ["the venue", "Club Secreto"],
    ["the set description", "no compartir"],
    ["a track comment", "regalo de mi ex"],
    ["the file path with the home folder", "juanaperez"],
    ["the Traktor header", "native-instruments"],
    ["the set's time slot", "1380"],
  ])("never contains %s", (_label, value) => {
    expect(serialized).not.toContain(value)
  })

  it("keeps the system prompt free of anything about the user", () => {
    expect(typeof params.system).toBe("string")
    expect(params.system as string).not.toMatch(/Juana|Palermo|@|profile|user id/i)
  })
})

describe("the audit document keeps up with the payload", () => {
  // Every field that leaves must have a row in the field-by-field table. The
  // backticked name is the anchor, so prose that merely mentions a word does
  // not count.
  const sentFields = [
    "context",
    "genre",
    "ideal_curve",
    "tracks[].id",
    "tracks[].title",
    "tracks[].artist",
    "tracks[].bpm",
    "tracks[].key",
    "tracks[].energy",
    "system",
    "model",
  ]

  it("pins the same field list this file asserts above", () => {
    // If the assertions above change, this list has to change with them.
    const trackFields = (userContent.tracks as Record<string, unknown>[])[0]
    const derived = [
      ...Object.keys(userContent).filter((key) => key !== "tracks"),
      ...Object.keys(trackFields).map((key) => `tracks[].${key}`),
      "system",
      "model",
    ]
    expect(derived.sort()).toEqual([...sentFields].sort())
  })

  it.each(sentFields)("names `%s` in its table", (field) => {
    expect(AUDIT).toContain(`\`${field}\``)
  })
})
