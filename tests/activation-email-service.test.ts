import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

/**
 * Sending the activation emails, with Resend mocked at the network.
 *
 * `fetch` is the mock, not `sendTransactionalEmail`: the real sender runs, so
 * "nothing was sent" means no request to api.resend.com left the process — the
 * strongest form of the claim, and the one the flag exists to guarantee.
 *
 * The database is a small in-memory fake that understands the handful of calls
 * this service makes, including `consume_feature_quota` with its
 * insert-or-refuse semantics, which is what the "at most once" guarantee rests
 * on.
 */

// --- fake Supabase -----------------------------------------------------------

interface FakeProfile {
  id: string
  email: string
  preferred_locale: string | null
  created_at: string
  suspended_at: string | null
  deletion_requested_at: string | null
}

const db = {
  profiles: [] as FakeProfile[],
  playlists: [] as { user_id: string }[],
  usage: new Map<string, number>(),
  rpcCalls: 0,
  fromCalls: [] as string[],
  filters: [] as [string, string, unknown][],
}

function profilesQuery() {
  const filters: ((row: FakeProfile) => boolean)[] = []
  let limit = Infinity

  const query = {
    select: () => query,
    gte: (column: keyof FakeProfile, value: string) => {
      db.filters.push(["gte", column, value])
      filters.push((row) => String(row[column]) >= value)
      return query
    },
    lte: (column: keyof FakeProfile, value: string) => {
      db.filters.push(["lte", column, value])
      filters.push((row) => String(row[column]) <= value)
      return query
    },
    is: (column: keyof FakeProfile, value: null) => {
      db.filters.push(["is", column, value])
      filters.push((row) => row[column] === value)
      return query
    },
    order: () => query,
    limit: (count: number) => {
      limit = count
      return query
    },
    then: (resolve: (value: unknown) => unknown) =>
      resolve({
        data: db.profiles
          .filter((row) => filters.every((keep) => keep(row)))
          .slice(0, limit)
          .map(({ id, email, preferred_locale }) => ({ id, email, preferred_locale })),
        error: null,
      }),
  }

  return query
}

function playlistsQuery() {
  const query = {
    select: () => query,
    in: (_column: string, ids: string[]) => ({
      then: (resolve: (value: unknown) => unknown) =>
        resolve({
          data: db.playlists.filter((row) => ids.includes(row.user_id)),
          error: null,
        }),
    }),
  }

  return query
}

const fakeClient = {
  from: (table: string) => {
    db.fromCalls.push(table)
    return table === "profiles" ? profilesQuery() : playlistsQuery()
  },
  rpc: async (
    name: string,
    args: { p_profile_id: string; p_capability: string; p_period_start: string; p_limit: number }
  ) => {
    db.rpcCalls += 1
    expect(name).toBe("consume_feature_quota")

    const key = `${args.p_profile_id}|${args.p_capability}|${args.p_period_start}`
    const used = db.usage.get(key) ?? 0

    if (used >= args.p_limit) {
      return { data: null, error: null }
    }

    db.usage.set(key, used + 1)
    return { data: used + 1, error: null }
  },
}

vi.mock("@/lib/supabase/server", () => ({
  getSupabaseAdminClient: () => fakeClient,
}))

vi.mock("@/lib/observability/logger", () => ({
  logError: vi.fn(),
  logInfo: vi.fn(),
  logWarn: vi.fn(),
}))

const after = vi.fn((task: () => unknown) => {
  void task()
})

vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: (task: () => unknown) => after(task),
}))

const {
  REMINDER_CLAIM,
  WELCOME_CLAIM,
  scheduleWelcomeEmail,
  sendActivationReminders,
  sendWelcomeEmailIfNew,
} = await import("@/services/activation-email-service")
const { GET } = await import("@/app/api/cron/activation-emails/route")

// --- helpers -----------------------------------------------------------------

const NOW = new Date("2026-12-16T15:00:00.000Z")
const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const SECRET = "cron_secret_for_activation_tests"

const resend = vi.fn<(url: string, init: RequestInit) => Promise<Response>>()

function sentMails(): { to: string[]; subject: string }[] {
  return resend.mock.calls.map(([, init]) => JSON.parse(String(init.body)))
}

function profile(overrides: Partial<FakeProfile> & { id: string }): FakeProfile {
  return {
    email: `${overrides.id}@example.test`,
    preferred_locale: null,
    created_at: new Date(NOW.getTime() - HOUR).toISOString(),
    suspended_at: null,
    deletion_requested_at: null,
    ...overrides,
  }
}

function cron(authorization?: string) {
  return GET(
    new Request("https://energycurve.app/api/cron/activation-emails", {
      headers: authorization ? { authorization } : {},
    })
  )
}

beforeEach(() => {
  db.profiles = []
  db.playlists = []
  db.usage.clear()
  db.rpcCalls = 0
  db.fromCalls = []
  db.filters = []
  after.mockClear()
  resend.mockReset()
  resend.mockResolvedValue(new Response("{}", { status: 200 }))
  vi.stubGlobal("fetch", resend)
  vi.stubEnv("RESEND_API_KEY", "re_test_not_a_real_key")
  vi.stubEnv("RESEND_FROM_EMAIL", "EnergyCurve <hello@example.test>")
  vi.stubEnv("CRON_SECRET", SECRET)
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

// --- flag off: nothing, anywhere ---------------------------------------------

describe.each([
  ["absent", undefined],
  ["false", "false"],
  ["anything but \"true\"", "1"],
])("with the flag %s, nothing is sent", (_label, value) => {
  beforeEach(() => {
    vi.stubEnv("ACTIVATION_EMAILS_ENABLED", value)
    db.profiles = [
      profile({ id: "new" }),
      profile({ id: "stalled", created_at: new Date(NOW.getTime() - 4 * DAY).toISOString() }),
    ]
  })

  it("no welcome — not even a database call", async () => {
    await expect(sendWelcomeEmailIfNew(db.profiles[0], NOW)).resolves.toBe("disabled")

    expect(resend).not.toHaveBeenCalled()
    expect(db.rpcCalls).toBe(0)
  })

  it("no welcome scheduled after a login", () => {
    scheduleWelcomeEmail(db.profiles[0])

    expect(after).not.toHaveBeenCalled()
    expect(resend).not.toHaveBeenCalled()
  })

  it("no reminder — the pass returns before reading a profile", async () => {
    await expect(sendActivationReminders(NOW)).resolves.toMatchObject({
      enabled: false,
      sent: 0,
    })

    expect(resend).not.toHaveBeenCalled()
    expect(db.fromCalls).toEqual([])
    expect(db.rpcCalls).toBe(0)
  })

  it("the cron answers 200 with enabled: false and touches nothing", async () => {
    const response = await cron(`Bearer ${SECRET}`)

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ ok: true, enabled: false })
    expect(resend).not.toHaveBeenCalled()
    expect(db.fromCalls).toEqual([])
  })
})

// --- flag on: the welcome ----------------------------------------------------

describe("the welcome, with the flag on", () => {
  beforeEach(() => {
    vi.stubEnv("ACTIVATION_EMAILS_ENABLED", "true")
  })

  it("goes to a profile created in the last 24 hours, in English when it never chose", async () => {
    const fresh = profile({ id: "fresh" })

    await expect(sendWelcomeEmailIfNew(fresh, NOW)).resolves.toBe("sent")

    expect(resend).toHaveBeenCalledTimes(1)
    expect(resend.mock.calls[0][0]).toBe("https://api.resend.com/emails")
    expect(sentMails()[0]).toMatchObject({
      to: ["fresh@example.test"],
      subject: "Welcome to EnergyCurve",
    })
  })

  it("is written in the profile's preferred_locale", async () => {
    await sendWelcomeEmailIfNew(profile({ id: "es", preferred_locale: "es" }), NOW)

    expect(sentMails()[0].subject).toBe("Te damos la bienvenida a EnergyCurve")
  })

  it("is sent once, however many times the person logs in that day", async () => {
    const fresh = profile({ id: "fresh" })

    expect(await sendWelcomeEmailIfNew(fresh, NOW)).toBe("sent")
    expect(await sendWelcomeEmailIfNew(fresh, NOW)).toBe("already_sent")
    expect(await sendWelcomeEmailIfNew(fresh, new Date(NOW.getTime() + HOUR))).toBe(
      "already_sent"
    )

    expect(resend).toHaveBeenCalledTimes(1)
  })

  it("is not sent to an existing account logging in after the flag goes on", async () => {
    const old = profile({
      id: "old",
      created_at: new Date(NOW.getTime() - 25 * HOUR).toISOString(),
    })

    await expect(sendWelcomeEmailIfNew(old, NOW)).resolves.toBe("not_new")
    expect(resend).not.toHaveBeenCalled()
    expect(db.rpcCalls).toBe(0)
  })

  it("is not sent to a suspended account", async () => {
    const suspended = profile({ id: "s", suspended_at: NOW.toISOString() })

    await expect(sendWelcomeEmailIfNew(suspended, NOW)).resolves.toBe("suspended")
    expect(resend).not.toHaveBeenCalled()
  })

  it("is not retried after Resend fails — never two beats always one", async () => {
    resend.mockResolvedValueOnce(new Response("boom", { status: 500 }))
    const fresh = profile({ id: "fresh" })

    expect(await sendWelcomeEmailIfNew(fresh, NOW)).toBe("failed")
    expect(await sendWelcomeEmailIfNew(fresh, NOW)).toBe("already_sent")
    expect(resend).toHaveBeenCalledTimes(1)
  })

  it("sends nothing and claims nothing when Resend is not configured", async () => {
    vi.stubEnv("RESEND_API_KEY", "")

    await expect(sendWelcomeEmailIfNew(profile({ id: "fresh" }), NOW)).resolves.toBe(
      "not_configured"
    )
    expect(db.rpcCalls).toBe(0)
  })

  it("is scheduled with after(), so the login does not wait on Resend", () => {
    scheduleWelcomeEmail(profile({ id: "fresh" }))

    expect(after).toHaveBeenCalledTimes(1)
  })
})

// --- flag on: the reminder ---------------------------------------------------

describe("the reminder, with the flag on", () => {
  beforeEach(() => {
    vi.stubEnv("ACTIVATION_EMAILS_ENABLED", "true")

    const daysAgo = (days: number) => new Date(NOW.getTime() - days * DAY).toISOString()

    db.profiles = [
      profile({ id: "stalled-en", created_at: daysAgo(4) }),
      profile({ id: "stalled-es", created_at: daysAgo(5), preferred_locale: "es" }),
      profile({ id: "has-a-set", created_at: daysAgo(4) }),
      profile({ id: "too-new", created_at: daysAgo(2) }),
      profile({ id: "too-old", created_at: daysAgo(30) }),
      profile({ id: "suspended", created_at: daysAgo(4), suspended_at: daysAgo(1) }),
      profile({ id: "leaving", created_at: daysAgo(4), deletion_requested_at: daysAgo(1) }),
    ]
    db.playlists = [{ user_id: "has-a-set" }]
  })

  it("goes only to accounts 3-7 days old, active, with no set", async () => {
    const result = await sendActivationReminders(NOW)

    expect(result).toMatchObject({ enabled: true, candidates: 3, withoutSets: 2, sent: 2 })
    expect(sentMails().map((mail) => mail.to[0]).sort()).toEqual([
      "stalled-en@example.test",
      "stalled-es@example.test",
    ])
  })

  it("asks the database for exactly that window", async () => {
    await sendActivationReminders(NOW)

    expect(db.filters).toContainEqual([
      "lte",
      "created_at",
      new Date(NOW.getTime() - 3 * DAY).toISOString(),
    ])
    expect(db.filters).toContainEqual([
      "gte",
      "created_at",
      new Date(NOW.getTime() - 7 * DAY).toISOString(),
    ])
  })

  it("is written in each person's language", async () => {
    await sendActivationReminders(NOW)

    const subjects = Object.fromEntries(sentMails().map((mail) => [mail.to[0], mail.subject]))

    expect(subjects["stalled-en@example.test"]).toBe("One set is all it takes")
    expect(subjects["stalled-es@example.test"]).toBe("Con un set alcanza")
  })

  it("is sent once per person, across every daily run in the window", async () => {
    await sendActivationReminders(NOW)
    const sameDay = await sendActivationReminders(NOW)
    // A day later "too-new" has turned three days old and becomes eligible: it
    // gets its one reminder, and the two already reminded are skipped.
    const nextDay = await sendActivationReminders(new Date(NOW.getTime() + DAY))
    const dayAfter = await sendActivationReminders(new Date(NOW.getTime() + 2 * DAY))

    expect(sameDay).toMatchObject({ sent: 0, alreadySent: 2 })
    expect(nextDay).toMatchObject({ sent: 1, alreadySent: 2 })
    expect(dayAfter).toMatchObject({ sent: 0, alreadySent: 3 })
    expect(resend).toHaveBeenCalledTimes(3)
    expect(new Set(sentMails().map((mail) => mail.to[0])).size).toBe(3)
  })

  it("is not retried after Resend fails", async () => {
    resend.mockResolvedValue(new Response("boom", { status: 500 }))

    expect(await sendActivationReminders(NOW)).toMatchObject({ sent: 0, failed: 2 })

    resend.mockResolvedValue(new Response("{}", { status: 200 }))

    expect(await sendActivationReminders(NOW)).toMatchObject({ sent: 0, alreadySent: 2 })
  })

  it("is independent of the welcome: having had one does not cancel the other", async () => {
    db.usage.set(`stalled-en|${WELCOME_CLAIM}|2000-01-01`, 1)

    expect(await sendActivationReminders(NOW)).toMatchObject({ sent: 2 })
    expect(db.usage.get(`stalled-en|${REMINDER_CLAIM}|2000-01-01`)).toBe(1)
  })

  it("runs from the cron with the right secret", async () => {
    const response = await cron(`Bearer ${SECRET}`)

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({ ok: true, enabled: true, sent: 2 })
  })
})

// --- the cron's door -----------------------------------------------------------

describe("who can trigger the cron", () => {
  beforeEach(() => {
    vi.stubEnv("ACTIVATION_EMAILS_ENABLED", "true")
    db.profiles = [
      profile({ id: "stalled", created_at: new Date(NOW.getTime() - 4 * DAY).toISOString() }),
    ]
  })

  it("refuses no header, the wrong secret, and the secret without Bearer", async () => {
    expect((await cron()).status).toBe(401)
    expect((await cron("Bearer wrong")).status).toBe(401)
    expect((await cron(SECRET)).status).toBe(401)
    expect(resend).not.toHaveBeenCalled()
  })

  it("answers 503 and sends nothing when CRON_SECRET is unset", async () => {
    vi.stubEnv("CRON_SECRET", "")

    expect((await cron("Bearer ")).status).toBe(503)
    expect(resend).not.toHaveBeenCalled()
  })
})
