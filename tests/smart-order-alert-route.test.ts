import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { createFakeSupabase, type FakeSupabase } from "./helpers/supabase-fake"

/**
 * The alert, end to end through the smart-order route.
 *
 * The route knows who asked (an email, a WorkOS id, a profile id), which
 * playlist and which tracks. The mail must carry none of it. Driven to a real
 * `not_configured` fallback — no ANTHROPIC_API_KEY, so no network — with the
 * alert service, the latch and the mail builder all real. Only the send and
 * the database are fakes.
 */

const USER_EMAIL = "dj.private@example.com"
const WORKOS_ID = "user_01PRIVATEWORKOSID"
const PROFILE_ID = "6f1c2a9e-1111-4b2c-9d3e-aaaaaaaaaaaa"
const PLAYLIST_ID = "9a8b7c6d-2222-4e5f-8a9b-bbbbbbbbbbbb"
const PLAYLIST_NAME = "Secret Warehouse Night"
const TRACK_TITLE = "Unreleased Dubplate"
const ARTIST = "Private Artist"

let fake: FakeSupabase
const sent: Array<{ to: string; subject: string; text: string; html: string }> = []
const afterTasks: Array<() => unknown> = []

vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: (task: () => unknown) => {
    afterTasks.push(task)
  },
}))
vi.mock("@workos-inc/authkit-nextjs", () => ({
  withAuth: async () => ({ user: { id: WORKOS_ID, email: USER_EMAIL } }),
}))
vi.mock("@/services/profile-service", () => ({
  syncProfileFromWorkOSUser: async () => ({ id: PROFILE_ID }),
}))
vi.mock("@/services/playlist-service", () => ({
  getOwnedPlaylistWithTracks: async () => ({
    id: PLAYLIST_ID,
    name: PLAYLIST_NAME,
    genre: "techno",
    context: "main",
    tracks: Array.from({ length: 8 }, (_, index) => ({
      id: `${index}0000000-3333-4a4a-8b8b-cccccccccccc`,
      name: `${TRACK_TITLE} ${index}`,
      artist: ARTIST,
      bpm: 128 + index,
      energy_score: 5,
      position: index + 1,
    })),
  }),
}))
vi.mock("@/services/billing-service", () => ({
  getProfileBilling: async () => ({ plan: "pro", status: "active" }),
}))
vi.mock("@/services/usage-service", () => ({
  readQuota: async () => ({ allowed: true, used: 0, limit: 3 }),
  consumeQuota: vi.fn(async () => undefined),
}))
vi.mock("@/lib/supabase/server", () => ({ getSupabaseAdminClient: () => fake }))
vi.mock("@/lib/email/send-email", () => ({
  isEmailDeliveryConfigured: () => true,
  sendTransactionalEmail: async (mail: (typeof sent)[number]) => {
    sent.push(mail)
    return true
  },
}))
vi.mock("@/lib/backstage/config", () => ({
  getBackstageAdminEmails: () => ["admin@example.com"],
}))
vi.mock("@/lib/observability/logger", () => ({
  logError: vi.fn(),
  logInfo: vi.fn(),
  logWarn: vi.fn(),
}))
vi.mock("@/lib/analytics/posthog-server", () => ({ captureServerEvent: vi.fn() }))

const { POST } = await import("@/app/api/playlists/[id]/smart-order/route")

async function order() {
  const response = await POST(
    new Request("https://energycurve.app/api/playlists/x/smart-order", { method: "POST" }),
    { params: Promise.resolve({ id: PLAYLIST_ID }) }
  )
  return response.text()
}

async function runAfterTasks() {
  for (const task of afterTasks.splice(0)) {
    await task()
  }
}

beforeEach(() => {
  fake = createFakeSupabase()
  sent.length = 0
  afterTasks.length = 0
  vi.stubEnv("ANTHROPIC_API_KEY", "")
  vi.stubEnv("VERCEL_ENV", "preview")
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("the smart-order route's alert", () => {
  it("answers the DJ first, and mails only after the response", async () => {
    const body = await order()

    // The order is in the response and nothing was sent while it streamed.
    expect(body).toContain('"reason":"not_configured"')
    expect(sent).toHaveLength(0)
    expect(afterTasks).toHaveLength(1)

    await runAfterTasks()
    expect(sent).toHaveLength(1)
    expect(sent[0].subject).toContain("ANTHROPIC_API_KEY isn't set")
  })

  it("carries nothing about the person, the playlist or the tracks", async () => {
    await order()
    await runAfterTasks()

    const leaving = JSON.stringify({
      subject: sent[0].subject,
      text: sent[0].text,
      html: sent[0].html,
    })

    for (const secret of [
      USER_EMAIL,
      WORKOS_ID,
      PROFILE_ID,
      PLAYLIST_ID,
      PLAYLIST_NAME,
      TRACK_TITLE,
      ARTIST,
    ]) {
      expect(leaving).not.toContain(secret)
    }
    // The run the route recorded is counted: the record is written before the
    // alert reads the count. (The fake doesn't fill `created_at`'s default, so
    // the number itself is asserted in smart-order-alert.test.ts with seeded
    // rows; here, the order of the two statements.)
    const runs = fake.log.filter((statement) => statement.table === "smart_order_runs")
    expect(runs.map((statement) => statement.op)).toEqual(["insert", "select"])
    expect(sent[0].text).toMatch(/\d+ smart orderings? fell back for this reason/)
  })

  it("mails once however many DJs hit the same outage that day", async () => {
    for (let i = 0; i < 4; i += 1) {
      await order()
      await runAfterTasks()
    }

    expect(sent).toHaveLength(1)
  })
})
