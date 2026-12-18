import { readFileSync } from "node:fs"

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { sendConsentRecord } from "@/components/privacy/consent-record"
import { PAGE_LAST_MODIFIED } from "@/lib/content/page-metadata"
import { decisionFromEvent } from "@/lib/privacy/consent-record"

import { createFakeSupabase, type FakeSupabase } from "./helpers/supabase-fake"

/**
 * Robertino's decision of 17/12/2026 (PR 2, point 3): the server keeps a
 * minimal record of a signed-in person's analytics answer. Account, date,
 * answer, policy version; no IP, no user agent. It goes out in the data export
 * and goes with the account.
 */

describe("what counts as an answer", () => {
  it("records accept and decline, and not 'change my choice'", () => {
    expect(decisionFromEvent("granted", "granted")).toBe("granted")
    expect(decisionFromEvent("denied", "denied")).toBe("denied")
    expect(decisionFromEvent("unset", "unset")).toBeNull()
    expect(decisionFromEvent(undefined, "granted")).toBeNull()
  })

  it("records what is in force: a 'yes' under Do Not Track stays a 'no'", () => {
    expect(decisionFromEvent("granted", "denied")).toBe("denied")
  })
})

describe("the browser sends it", () => {
  it("as one POST with the answer and nothing else", async () => {
    const send = vi.fn(async () => new Response(null, { status: 200 }))

    expect(await sendConsentRecord("granted", send as unknown as typeof fetch)).toBe("sent")
    expect(send).toHaveBeenCalledWith("/api/privacy/consent-record", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision: "granted" }),
      keepalive: true,
    })
  })

  it("does not throw when offline", async () => {
    const send = vi.fn(async () => {
      throw new TypeError("offline")
    })

    expect(await sendConsentRecord("denied", send as unknown as typeof fetch)).toBe("failed")
  })
})

let fake: FakeSupabase
const auth = vi.hoisted(() => ({ user: null as null | { id: string; email: string } }))
const rate = vi.hoisted(() => ({ allowed: true }))

vi.mock("server-only", () => ({}))
vi.mock("@/lib/supabase/server", () => ({ getSupabaseAdminClient: () => fake }))
vi.mock("@workos-inc/authkit-nextjs", () => ({
  withAuth: async () => ({ user: auth.user }),
  getWorkOS: vi.fn(),
}))
vi.mock("@/services/profile-service", () => ({
  getProfileByWorkOSUserId: async (workosId: string) =>
    fake.tables.profiles.find((profile) => profile.workos_user_id === workosId) ?? null,
}))
vi.mock("@/services/rate-limit-service", () => ({
  consumeRateLimit: async () => ({ allowed: rate.allowed, retryAfterMs: 0 }),
}))
vi.mock("@/lib/observability/logger", () => ({
  logInfo: vi.fn(),
  logError: vi.fn(),
  logWarn: vi.fn(),
}))

function seed() {
  return createFakeSupabase({
    profiles: [{ id: "profile-1", workos_user_id: "w-1", email: "dj@example.com" }],
    analytics_consent_records: [],
  })
}

describe("POST /api/privacy/consent-record", () => {
  const post = async (body: string, headers: Record<string, string> = {}) => {
    const { POST } = await import("@/app/api/privacy/consent-record/route")

    return POST(
      new Request("https://energycurve.app/api/privacy/consent-record", {
        method: "POST",
        body,
        headers: { "user-agent": "Mozilla/5.0 Secret Browser", "x-forwarded-for": "203.0.113.9", ...headers },
      })
    )
  }

  beforeEach(() => {
    fake = seed()
    rate.allowed = true
  })

  afterEach(() => {
    auth.user = null
  })

  it("keeps nothing without a session", async () => {
    expect((await post('{"decision":"granted"}')).status).toBe(401)
    expect(fake.tables.analytics_consent_records).toHaveLength(0)
  })

  it("refuses another origin", async () => {
    auth.user = { id: "w-1", email: "dj@example.com" }

    expect((await post('{"decision":"granted"}', { origin: "https://evil.example" })).status).toBe(403)
  })

  it("refuses anything but an answer", async () => {
    auth.user = { id: "w-1", email: "dj@example.com" }

    expect((await post("{nope")).status).toBe(400)
    expect((await post('{"decision":"unset"}')).status).toBe(400)
    expect((await post("x".repeat(300))).status).toBe(413)
  })

  it("records account, answer and policy version, and no IP or user agent", async () => {
    auth.user = { id: "w-1", email: "dj@example.com" }

    const response = await post('{"decision":"granted"}')

    expect(await response.json()).toEqual({ outcome: "recorded" })

    const [row] = fake.tables.analytics_consent_records
    // The fake gives the row an id; the date is the database's default.
    const written = { ...row }
    delete written.id
    expect(written).toEqual({
      profile_id: "profile-1",
      decision: "granted",
      policy_version: PAGE_LAST_MODIFIED["/privacy"],
    })
    expect(JSON.stringify(row)).not.toMatch(/203\.0\.113\.9|Secret Browser/)
  })

  it("never creates an account to answer", async () => {
    auth.user = { id: "w-unknown", email: "new@example.com" }

    expect(await (await post('{"decision":"denied"}')).json()).toEqual({ outcome: "no_account" })
    expect(fake.tables.analytics_consent_records).toHaveLength(0)
  })

  it("stops a loop", async () => {
    auth.user = { id: "w-1", email: "dj@example.com" }
    rate.allowed = false

    expect((await post('{"decision":"denied"}')).status).toBe(429)
  })

  it("works before migration 0039: says so and keeps nothing", async () => {
    auth.user = { id: "w-1", email: "dj@example.com" }
    fake.failNext(
      "analytics_consent_records",
      'relation "public.analytics_consent_records" does not exist'
    )

    expect(await (await post('{"decision":"granted"}')).json()).toEqual({ outcome: "not_migrated" })
  })
})

describe("in the data export", () => {
  beforeEach(() => {
    fake = createFakeSupabase({
      profiles: [
        { id: "profile-1", email: "dj@example.com", created_at: "2026-04-01T00:00:00.000Z" },
        { id: "profile-2", email: "other@example.com", created_at: "2026-04-01T00:00:00.000Z" },
      ],
      analytics_consent_records: [
        { id: "r1", profile_id: "profile-1", created_at: "2026-12-18T10:00:00Z", decision: "granted", policy_version: "2026-12-18" },
        { id: "r2", profile_id: "profile-2", created_at: "2026-12-18T11:00:00Z", decision: "denied", policy_version: "2026-12-18" },
      ],
    })
  })

  it("carries my answers and only mine", async () => {
    const { buildAccountExport } = await import("@/services/data-export-service")
    const data = await buildAccountExport("profile-1")

    expect(data?.counts.analyticsConsent).toBe(1)
    expect(data?.analyticsConsent).toEqual([
      { id: "r1", created_at: "2026-12-18T10:00:00Z", decision: "granted", policy_version: "2026-12-18" },
    ])
  })

  it("still exports, with no answers, before migration 0039", async () => {
    fake.failNext(
      "analytics_consent_records",
      'relation "public.analytics_consent_records" does not exist'
    )
    const { buildAccountExport } = await import("@/services/data-export-service")

    expect((await buildAccountExport("profile-1"))?.analyticsConsent).toEqual([])
  })

  it("fails loudly on any other read error, like every table", async () => {
    fake.failNext("analytics_consent_records", "connection reset")
    const { buildAccountExport } = await import("@/services/data-export-service")

    await expect(buildAccountExport("profile-1")).rejects.toThrow()
  })
})

describe("deleted with the account", () => {
  it("hangs off the profile with on delete cascade", () => {
    const sql = readFileSync("supabase/migrations/0039_analytics_consent_records.sql", "utf8")

    expect(sql).toMatch(/profile_id uuid not null references public\.profiles\(id\) on delete cascade/)
    expect(sql).not.toMatch(/\b(ip|user_agent|ip_address)\b\s+(text|inet)/i)
  })
})

describe("the privacy policy says so", () => {
  it("in English and Spanish, with no IP and a legal basis", async () => {
    const { getLegalCopy } = await import("@/lib/content/legal-copy")
    const en = JSON.stringify(getLegalCopy("en", "privacy"))
    const es = JSON.stringify(getLegalCopy("es", "privacy"))

    expect(en).toContain("we keep a record of that answer with your account")
    expect(en).toContain("No IP address and no browser details")
    expect(en).toContain("The record of your analytics answer")
    expect(es).toContain("guardamos con tu cuenta un registro de esa respuesta")
    expect(es).toContain("Sin dirección IP ni datos del navegador")
    expect(es).toContain("El registro de tu respuesta sobre la analítica")
  })
})
