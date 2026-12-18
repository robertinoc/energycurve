import { beforeEach, describe, expect, it, vi } from "vitest"

import { createFakeSupabase, type FakeSupabase, type Tables } from "./helpers/supabase-fake"

/**
 * What measuring a set may and may not write over.
 *
 * Before this, "Measure the audio" overwrote BPM, key and features
 * unconditionally — a failed detection wrote null over a key from the DJ's own
 * Rekordbox — and the title lookup, through the same function, wrote
 * `audio_features: null` over features measured earlier. The rules now, for
 * every caller of `applyMeasuredAudio`:
 *
 * - nothing stored becomes null;
 * - a key lands only where the stored one is empty or was itself detected,
 *   and the file's tag ranks above a detection;
 * - the condition is in the UPDATE, never in a read before it.
 *
 * The actions run for real, with only their edges mocked; the writes go
 * through the real service into the Supabase fake, which applies the filters.
 */

const PROFILE = "profile_1"
const PLAYLIST = "00000000-0000-4000-8000-000000000001"
const T = (n: number) => `00000000-0000-4000-8000-0000000001${String(n).padStart(2, "0")}`

let fake: FakeSupabase

const state = vi.hoisted(() => ({
  plan: "pro_plus" as "free" | "pro" | "pro_plus",
  lookup: [] as Array<{
    trackId: string
    result: { bpm: number | null; musicalKey: string | null } | null
  }>,
}))

vi.mock("@/lib/supabase/server", () => ({ getSupabaseAdminClient: () => fake }))
vi.mock("@workos-inc/authkit-nextjs", () => ({
  withAuth: async () => ({
    user: { id: "user_1", email: "dj@example.com", firstName: null, lastName: null },
  }),
  getWorkOS: vi.fn(),
}))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`)
  },
}))
vi.mock("@/lib/server-locale", () => ({ getRequestLocale: vi.fn(async () => "en") }))
vi.mock("@/lib/analytics/posthog-server", () => ({ captureServerEvent: vi.fn() }))
vi.mock("@/lib/observability/logger", () => ({
  logError: vi.fn(),
  logWarn: vi.fn(),
  logInfo: vi.fn(),
}))
vi.mock("@/services/profile-service", () => ({
  syncProfileFromWorkOSUser: async () => ({
    id: PROFILE,
    email: "dj@example.com",
    suspended_at: null,
  }),
}))
vi.mock("@/services/rate-limit-service", () => ({
  consumeRateLimit: async () => ({ allowed: true }),
}))
vi.mock("@/services/billing-service", () => ({
  getProfileBilling: async () => ({ plan: state.plan, status: "active" }),
}))
vi.mock("@/services/title-lookup-service", () => ({
  isTitleLookupConfigured: () => true,
  lookupTracks: async () => state.lookup,
}))

const { applyMeasuredAudioAction, lookupTitlesAction } = await import(
  "@/app/(en)/dashboard/playlists/actions"
)
const service = await import("@/services/playlist-service")

const FEATURES = { version: 1, rms: 0.4 }

type TrackSeed = {
  bpm?: number | null
  musical_key?: string | null
  musical_key_source?: string | null
  audio_features?: unknown
}

function seed(tracks: TrackSeed[]): Tables {
  return {
    playlists: [{ id: PLAYLIST, user_id: PROFILE, name: "Night" }],
    tracks: tracks.map((track, index) => ({
      id: T(index + 1),
      playlist_id: PLAYLIST,
      position: index + 1,
      artist: `Artist ${index + 1}`,
      name: `Track ${index + 1}`,
      bpm: null,
      musical_key: null,
      musical_key_source: null,
      audio_features: null,
      ...track,
    })),
  }
}

function track(n: number) {
  return fake.tables.tracks.find((row) => row.id === T(n))!
}

/** One row of what the "Measure the audio" component sends. */
function measured(
  n: number,
  values: {
    bpm?: number | null
    detectedKey?: string | null
    taggedKey?: string | null
    features?: unknown
  } = {}
) {
  return {
    trackId: T(n),
    bpm: values.bpm ?? null,
    detectedKey: values.detectedKey ?? null,
    taggedKey: values.taggedKey ?? null,
    features: values.features ?? null,
  }
}

async function measure(updates: ReturnType<typeof measured>[]) {
  return applyMeasuredAudioAction({ playlistId: PLAYLIST, updates })
}

beforeEach(() => {
  state.plan = "pro_plus"
  state.lookup = []
})

describe("Measure the audio: the key", () => {
  it("leaves every protected key alone: import, tag, manual, lookup, and rows from before 0037", async () => {
    fake = createFakeSupabase(
      seed([
        { musical_key: "8A", musical_key_source: "import" },
        { musical_key: "Am", musical_key_source: "file_tag" },
        { musical_key: "5A", musical_key_source: "manual" },
        { musical_key: "11B", musical_key_source: "lookup" },
        { musical_key: "2A", musical_key_source: null },
      ])
    )

    const result = await measure(
      [1, 2, 3, 4, 5].map((n) => measured(n, { detectedKey: "C", taggedKey: "9B" }))
    )

    expect(result).toMatchObject({ ok: true, written: 0, keysWritten: 0 })
    expect([1, 2, 3, 4, 5].map((n) => [track(n).musical_key, track(n).musical_key_source])).toEqual([
      ["8A", "import"],
      ["Am", "file_tag"],
      ["5A", "manual"],
      ["11B", "lookup"],
      ["2A", null],
    ])
  })

  it("fills an empty key from the file's tag before the detection, normalized like an import", async () => {
    fake = createFakeSupabase(seed([{}, {}]))

    const result = await measure([
      measured(1, { detectedKey: "C", taggedKey: "  8A\u0007 " }),
      measured(2, { detectedKey: "Am", taggedKey: null }),
    ])

    expect(result).toMatchObject({ ok: true, written: 2, keysWritten: 2 })
    expect([track(1).musical_key, track(1).musical_key_source]).toEqual(["8A", "file_tag"])
    expect([track(2).musical_key, track(2).musical_key_source]).toEqual(["Am", "detected"])
  })

  it("ignores a tag no import would store as a key (over 12 characters), and falls back to the detection", async () => {
    fake = createFakeSupabase(seed([{}]))

    await measure([measured(1, { detectedKey: "Em", taggedKey: "not a key at all, a sentence" })])

    expect([track(1).musical_key, track(1).musical_key_source]).toEqual(["Em", "detected"])
  })

  it("replaces a key it detected before, by a new detection or by the file's tag", async () => {
    fake = createFakeSupabase(
      seed([
        { musical_key: "G", musical_key_source: "detected" },
        { musical_key: "G", musical_key_source: "detected" },
      ])
    )

    await measure([
      measured(1, { detectedKey: "Gm" }),
      measured(2, { detectedKey: "Gm", taggedKey: "6A" }),
    ])

    expect([track(1).musical_key, track(1).musical_key_source]).toEqual(["Gm", "detected"])
    expect([track(2).musical_key, track(2).musical_key_source]).toEqual(["6A", "file_tag"])
  })

  it("puts the condition in the UPDATE itself, with no read of the key before it", async () => {
    fake = createFakeSupabase(seed([{}]))

    await measure([measured(1, { detectedKey: "Am" })])

    const tracksLog = fake.log.filter((statement) => statement.table === "tracks")
    const keyWrite = tracksLog.find(
      (statement) =>
        statement.op === "update" &&
        statement.filters.some(([, op]) => op === "or")
    )

    expect(keyWrite?.filters.find(([, op]) => op === "or")?.[0]).toBe(
      "musical_key.is.null,musical_key_source.eq.detected"
    )
    expect(tracksLog.filter((statement) => statement.op === "select")).toEqual([])
  })
})

describe("Measure the audio: nothing stored becomes null", () => {
  it("keeps the BPM, key and features when the measurement brought none", async () => {
    fake = createFakeSupabase(
      seed([{ bpm: 124, musical_key: "8A", musical_key_source: "import", audio_features: FEATURES }])
    )

    const result = await measure([measured(1)])

    expect(result).toMatchObject({ ok: true, written: 0 })
    expect(track(1)).toMatchObject({
      bpm: 124,
      musical_key: "8A",
      musical_key_source: "import",
      audio_features: FEATURES,
    })
  })

  // Decision of 17/12/2026: the key's rule from #326, applied to the BPM. This
  // test used to pin the opposite ("still writes a measured BPM over a stored
  // one"); that behaviour is what the decision removed.
  it("never writes a measured BPM over a stored one, and leaves the key", async () => {
    fake = createFakeSupabase(seed([{ bpm: 120, musical_key: "8A", musical_key_source: "import" }]))

    const result = await measure([measured(1, { bpm: 124, detectedKey: "C" })])

    expect(result).toMatchObject({ ok: true, written: 0, keysWritten: 0, bpmWritten: 0 })
    expect(track(1)).toMatchObject({ bpm: 120, musical_key: "8A", musical_key_source: "import" })
  })

  it("fills a BPM only where there was none, and says how many", async () => {
    fake = createFakeSupabase(seed([{ bpm: null }, { bpm: 128 }]))

    const result = await measure([measured(1, { bpm: 124 }), measured(2, { bpm: 131 })])

    expect(result).toMatchObject({ ok: true, written: 1, bpmWritten: 1 })
    expect(track(1).bpm).toBe(124)
    expect(track(2).bpm).toBe(128)
  })
})

describe("before migration 0037 runs", () => {
  it("still measures, and fills only empty keys, with no source", async () => {
    const tables = seed([{}, { musical_key: "G" }])
    for (const row of tables.tracks) delete row.musical_key_source
    fake = createFakeSupabase(tables, { missingColumns: { tracks: ["musical_key_source"] } })

    const result = await measure([
      measured(1, { bpm: 126, detectedKey: "Am" }),
      measured(2, { detectedKey: "Am" }),
    ])

    expect(result).toMatchObject({ ok: true, written: 1, keysWritten: 1 })
    expect(track(1)).toMatchObject({ bpm: 126, musical_key: "Am" })
    expect(track(1)).not.toHaveProperty("musical_key_source")
    expect(track(2).musical_key).toBe("G")
  })

  it("still imports a tracklist, without the source", async () => {
    fake = createFakeSupabase(
      { playlists: [{ id: PLAYLIST, user_id: PROFILE, name: "Night" }], tracks: [] },
      { missingColumns: { tracks: ["musical_key_source"] } }
    )

    await service.replaceTracks(PROFILE, PLAYLIST, [
      { artist: "A", name: "B", bpm: 124, energyScore: null, musicalKey: "8A", musicalKeySource: "import" },
    ])

    expect(fake.tables.tracks).toHaveLength(1)
    expect(fake.tables.tracks[0]).toMatchObject({ musical_key: "8A" })
    expect(fake.tables.tracks[0]).not.toHaveProperty("musical_key_source")
  })
})

describe("the title lookup, through the same write", () => {
  it("does not erase features measured earlier", async () => {
    fake = createFakeSupabase(seed([{ bpm: null, audio_features: FEATURES }]))
    state.lookup = [{ trackId: T(1), result: { bpm: 128, musicalKey: null } }]

    const result = await lookupTitlesAction(PLAYLIST)

    expect(result).toMatchObject({ ok: true, written: 1, asked: 1 })
    expect(track(1)).toMatchObject({ bpm: 128, audio_features: FEATURES })
  })

  it("does not replace a key the track already has, of any source", async () => {
    fake = createFakeSupabase(
      seed([
        { bpm: null, musical_key: "8A", musical_key_source: "import" },
        { bpm: null, musical_key: "G", musical_key_source: "detected" },
        { bpm: null, musical_key: "2A", musical_key_source: null },
      ])
    )
    state.lookup = [1, 2, 3].map((n) => ({
      trackId: T(n),
      result: { bpm: 130, musicalKey: "11B" },
    }))

    await lookupTitlesAction(PLAYLIST)

    expect([1, 2, 3].map((n) => [track(n).bpm, track(n).musical_key, track(n).musical_key_source])).toEqual([
      [130, "8A", "import"],
      [130, "G", "detected"],
      [130, "2A", null],
    ])
  })

  it("fills an empty key and says where it came from", async () => {
    fake = createFakeSupabase(seed([{ bpm: null }]))
    state.lookup = [{ trackId: T(1), result: { bpm: 122, musicalKey: "4A" } }]

    await lookupTitlesAction(PLAYLIST)

    expect(track(1)).toMatchObject({ bpm: 122, musical_key: "4A", musical_key_source: "lookup" })
  })
})

describe("the other writers say where their key came from", () => {
  it("an import stores its source next to each key, and none where there is no key", async () => {
    fake = createFakeSupabase({
      playlists: [{ id: PLAYLIST, user_id: PROFILE, name: "Night" }],
      tracks: [],
    })

    await service.replaceTracks(PROFILE, PLAYLIST, [
      { artist: "A", name: "One", bpm: 124, energyScore: null, musicalKey: "8A", musicalKeySource: "import" },
      { artist: "A", name: "Two", bpm: 124, energyScore: null, musicalKey: null, musicalKeySource: "import" },
    ])

    expect(fake.tables.tracks.map((row) => [row.musical_key, row.musical_key_source])).toEqual([
      ["8A", "import"],
      [null, null],
    ])
  })

  it("the form marks a key manual only when the DJ changed it", async () => {
    fake = createFakeSupabase(
      seed([
        { musical_key: "G", musical_key_source: "detected" },
        { musical_key: "G", musical_key_source: "detected" },
        { musical_key: "G", musical_key_source: "detected" },
      ])
    )
    const form = (n: number, musicalKey: string | null) =>
      service.updateTrack(PROFILE, PLAYLIST, T(n), {
        artist: "Fixed artist",
        name: `Track ${n}`,
        bpm: 124,
        energyScore: null,
        musicalKey,
        musicalKeySource: "manual",
      })

    await form(1, "G")
    await form(2, "Gm")
    await form(3, null)

    expect(track(1)).toMatchObject({ artist: "Fixed artist", musical_key: "G", musical_key_source: "detected" })
    expect(track(2)).toMatchObject({ musical_key: "Gm", musical_key_source: "manual" })
    expect(track(3)).toMatchObject({ musical_key: null, musical_key_source: null })
  })
})
