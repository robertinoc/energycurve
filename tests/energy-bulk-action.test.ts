import { beforeEach, describe, expect, it, vi } from "vitest"

/**
 * The server action behind «fill in energy»: who may write, what is checked
 * before the first write, and what is reported afterwards.
 */

const state = vi.hoisted(() => ({
  suspended: false,
  allowed: true,
  owned: true,
  writes: [] as unknown[],
  events: [] as unknown[],
  revalidated: [] as string[],
}))

vi.mock("@workos-inc/authkit-nextjs", () => ({
  withAuth: async () => ({ user: { id: "w1", email: "dj@example.com" } }),
}))
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`)
  },
}))
vi.mock("next/cache", () => ({
  revalidatePath: (path: string) => state.revalidated.push(path),
}))
vi.mock("@/lib/server-locale", () => ({ getRequestLocale: async () => "en" }))
vi.mock("@/services/profile-service", async (original) => ({
  ...(await original<object>()),
  syncProfileFromWorkOSUser: async () => ({
    id: "p1",
    suspended_at: state.suspended ? "2026-01-01" : null,
  }),
}))
vi.mock("@/services/rate-limit-service", async (original) => ({
  ...(await original<object>()),
  consumeRateLimit: async () => ({ allowed: state.allowed }),
}))
vi.mock("@/lib/analytics/posthog-server", () => ({
  captureServerEvent: (...args: unknown[]) => state.events.push(args),
}))
vi.mock("@/services/playlist-service", async (original) => ({
  ...(await original<object>()),
  getOwnedPlaylistWithTracks: async (profileId: string, id: string) =>
    state.owned && profileId === "p1"
      ? { id, tracks: [{ id: "a", name: "First" }, { id: "b", name: "Second" }] }
      : null,
  setTrackEnergies: async (...args: unknown[]) => {
    state.writes.push(args)
  },
}))

const { saveEnergiesAction } = await import("@/app/(en)/dashboard/playlists/actions")

beforeEach(() => {
  Object.assign(state, { suspended: false, allowed: true, owned: true })
  state.writes = []
  state.events = []
  state.revalidated = []
})

const entries = [
  { trackId: "a", value: "8" },
  { trackId: "b", value: "" },
]

describe("saving many energies", () => {
  it("writes once, counts without names, and refreshes the set", async () => {
    expect((await saveEnergiesAction("s1", entries)).ok).toBe(true)
    expect(state.writes).toHaveLength(1)
    expect(state.events).toEqual([["p1", "energy_bulk_saved", { filled: 1, emptied: 1 }]])
    expect(state.revalidated).toEqual(["/dashboard/playlists/s1"])
  })

  it("saves nothing when one value is wrong, and names it", async () => {
    const result = await saveEnergiesAction("s1", [entries[0]!, { trackId: "b", value: "12" }])

    expect(result.message).toContain("2. Second")
    expect(state.writes).toEqual([])
    expect(state.events).toEqual([])
  })

  it("writes nothing on someone else's set", async () => {
    state.owned = false

    expect((await saveEnergiesAction("s1", entries)).ok).toBe(false)
    expect(state.writes).toEqual([])
  })

  it("stops a suspended account", async () => {
    state.suspended = true

    await expect(saveEnergiesAction("s1", entries)).rejects.toThrow("redirect:/account-suspended")
    expect(state.writes).toEqual([])
  })

  it("stops past the rate limit", async () => {
    state.allowed = false

    expect((await saveEnergiesAction("s1", entries)).ok).toBe(false)
    expect(state.writes).toEqual([])
  })
})
