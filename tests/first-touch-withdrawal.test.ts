import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  isConsentWithdrawal,
  requestFirstTouchErasure,
} from "@/components/analytics/first-touch"

import { createFakeSupabase, type FakeSupabase } from "./helpers/supabase-fake"

/**
 * Robertino's decision of 17/12/2026 (pendientes row 30): when somebody
 * withdraws analytics consent while signed in, the first touch already on
 * their profile goes too — not only the copy waiting in the browser.
 */

describe("what counts as a withdrawal", () => {
  it("is granted → denied, and granted → unset ('change my choice')", () => {
    expect(isConsentWithdrawal("granted", "denied")).toBe(true)
    expect(isConsentWithdrawal("granted", "unset")).toBe(true)
  })

  it("is not the first answer, nor a refusal that was already there", () => {
    expect(isConsentWithdrawal(null, "denied")).toBe(false)
    expect(isConsentWithdrawal(null, "granted")).toBe(false)
    expect(isConsentWithdrawal("unset", "denied")).toBe(false)
    expect(isConsentWithdrawal("denied", "unset")).toBe(false)
    expect(isConsentWithdrawal("denied", "granted")).toBe(false)
    expect(isConsentWithdrawal("granted", "granted")).toBe(false)
  })
})

describe("the browser asks the server to erase", () => {
  it("sends one DELETE that survives the tab closing", async () => {
    const send = vi.fn(async () => new Response(null, { status: 200 }))

    expect(await requestFirstTouchErasure(send as unknown as typeof fetch)).toBe("sent")
    expect(send).toHaveBeenCalledWith("/api/attribution/first-touch", {
      method: "DELETE",
      keepalive: true,
    })
  })

  it("does not throw when offline", async () => {
    const send = vi.fn(async () => {
      throw new TypeError("offline")
    })

    expect(await requestFirstTouchErasure(send as unknown as typeof fetch)).toBe("failed")
  })
})

let fake: FakeSupabase

vi.mock("@/lib/supabase/server", () => ({ getSupabaseAdminClient: () => fake }))

const TOUCH = {
  first_touch_source: "instagram",
  first_touch_medium: "social",
  first_touch_campaign: "launch",
  first_touch_referrer: "l.instagram.com",
  first_touch_landing: "/",
  first_touch_at: "2026-10-18T10:00:00.000Z",
  first_touch_recorded_at: "2026-10-18T10:05:00.000Z",
}

const EMPTY = Object.fromEntries(Object.keys(TOUCH).map((key) => [key, null]))

function seed() {
  return createFakeSupabase({
    profiles: [
      { id: "with-touch", workos_user_id: "w-with", ...TOUCH },
      { id: "bystander", workos_user_id: "w-other", ...TOUCH },
      { id: "no-touch", workos_user_id: "w-none", ...EMPTY },
    ],
  })
}

const row = (id: string) => fake.tables.profiles.find((profile) => profile.id === id)

describe("eraseFirstTouch", () => {
  beforeEach(() => {
    fake = seed()
  })

  it("clears all seven columns, and only on that profile", async () => {
    const { eraseFirstTouch } = await import("@/services/attribution-service")

    expect(await eraseFirstTouch("with-touch")).toBe("erased")
    expect(row("with-touch")).toMatchObject(EMPTY)
    expect(row("bystander")).toMatchObject(TOUCH)
  })

  it("says so when there was nothing to erase", async () => {
    const { eraseFirstTouch } = await import("@/services/attribution-service")

    expect(await eraseFirstTouch("no-touch")).toBe("nothing_to_erase")
  })
})

const auth = vi.hoisted(() => ({ user: null as null | { id: string; email: string } }))

vi.mock("@workos-inc/authkit-nextjs", () => ({
  withAuth: async () => ({ user: auth.user }),
  getWorkOS: vi.fn(),
}))
vi.mock("@/services/profile-service", () => ({
  syncProfileFromWorkOSUser: vi.fn(),
  getProfileByWorkOSUserId: async (workosId: string) =>
    fake.tables.profiles.find((profile) => profile.workos_user_id === workosId) ?? null,
}))
vi.mock("@/lib/observability/logger", () => ({
  logInfo: vi.fn(),
  logError: vi.fn(),
  logWarn: vi.fn(),
}))

describe("DELETE /api/attribution/first-touch", () => {
  const remove = async (headers: Record<string, string> = {}) => {
    const { DELETE } = await import("@/app/api/attribution/first-touch/route")

    return DELETE(
      new Request("https://energycurve.app/api/attribution/first-touch", {
        method: "DELETE",
        headers,
      })
    )
  }

  beforeEach(() => {
    fake = seed()
  })

  afterEach(() => {
    auth.user = null
  })

  it("refuses a request without a session, and erases nothing", async () => {
    expect((await remove()).status).toBe(401)
    expect(row("with-touch")).toMatchObject(TOUCH)
  })

  it("refuses another origin", async () => {
    auth.user = { id: "w-with", email: "dj@example.com" }

    expect((await remove({ origin: "https://evil.example" })).status).toBe(403)
    expect(row("with-touch")).toMatchObject(TOUCH)
  })

  it("erases the signed-in person's first touch, and nobody else's", async () => {
    auth.user = { id: "w-with", email: "dj@example.com" }

    const response = await remove({ origin: "https://energycurve.app" })

    expect(await response.json()).toEqual({ outcome: "erased" })
    expect(row("with-touch")).toMatchObject(EMPTY)
    expect(row("bystander")).toMatchObject(TOUCH)
  })

  it("never creates a profile to answer a withdrawal", async () => {
    auth.user = { id: "w-unknown", email: "new@example.com" }

    expect(await (await remove()).json()).toEqual({ outcome: "nothing_to_erase" })
    expect(fake.tables.profiles).toHaveLength(3)
  })
})
