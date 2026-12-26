import { readFileSync, readdirSync, statSync } from "node:fs"
import { join, relative } from "node:path"

import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { YearSnapshotPanel } from "@/app/(en)/backstage/YearSnapshotPanel"
import {
  SNAPSHOT_METRICS,
  buildSnapshotCsv,
  buildYearSnapshot,
  cellText,
  groupedNotes,
  type SnapshotInput,
  type SnapshotMetricId,
  type SnapshotRead,
  type YearSnapshot,
} from "@/lib/backstage/year-snapshot"
import { createFakeSupabase, type FakeSupabase } from "./helpers/supabase-fake"

let fake: FakeSupabase

const log = vi.hoisted(() => ({ logInfo: vi.fn(), logError: vi.fn(), logWarn: vi.fn() }))
const withAuth = vi.hoisted(() => vi.fn())
vi.mock("@/lib/supabase/server", () => ({ getSupabaseAdminClient: () => fake }))
vi.mock("@/lib/observability/logger", () => log)
vi.mock("@workos-inc/authkit-nextjs", () => ({ withAuth }))
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`)
  },
}))

const ROOT = process.cwd()
const NOW = new Date("2026-12-26T12:00:00Z")

const ok = <T,>(rows: T[], truncated = false): SnapshotRead<T> => ({ available: true, rows, truncated })
const down = { available: false } as const
const profile = (id: string, createdAt: string, plan = "free", planStatus: string | null = null) => ({
  id,
  email: `${id}@example.com`,
  createdAt,
  plan,
  planStatus,
})
const did = (profileId: string, at: string) => ({ profileId, at })

const BASE: SnapshotInput = {
  now: NOW,
  courtesyList: "owner@example.com",
  profiles: ok([
    profile("owner", "2026-05-02T10:00:00Z", "pro_plus", "active"),
    profile("a", "2026-05-10T10:00:00Z", "pro", "active"),
    profile("b", "2026-08-31T23:30:00Z", "pro_plus", "past_due"),
    profile("c", "2026-10-03T10:00:00Z", "pro", "canceled"),
  ]),
  playlists: ok([
    did("a", "2026-05-10T11:00:00Z"), // the sign-up day: created, not came back
    did("a", "2026-05-20T11:00:00Z"),
    did("a", "2026-05-21T11:00:00Z"),
    did("b", "2026-10-05T11:00:00Z"),
  ]),
  analyses: ok([
    did("a", "2026-07-10T11:00:00Z"),
    did("b", "2026-10-06T11:00:00Z"),
    did("c", "2026-10-03T11:00:00Z"), // same day as the sign-up
  ]),
  payments: ok([
    did("a", "2026-09-05T00:00:00Z"),
    did("a", "2026-11-05T00:00:00Z"), // a second checkout is not a first payment
    did("owner", "2026-09-06T00:00:00Z"),
    did("c", "2026-10-07T00:00:00Z"),
  ]),
  billingLogSince: "2026-08-20T00:00:00Z",
  allowance: ok([{ periodStart: "2026-08-01", used: 1 }]),
  runs: ok([
    { at: "2026-11-26T10:34:00Z", source: "claude" },
    { at: "2026-11-27T10:00:00Z", source: "fallback" },
    { at: "2026-12-02T10:00:00Z", source: "claude" },
  ]),
  checkouts: [
    { month: "2026-08", started: 2, accounts: 1, otherServerEvents: 50 },
    { month: "2026-09", started: 0, accounts: 0, otherServerEvents: 40 },
    { month: "2026-10", started: 0, accounts: 0, otherServerEvents: 0 },
    { month: "2026-12", started: 3, accounts: 3, otherServerEvents: 20 },
  ],
}

function snapshot(overrides: Partial<SnapshotInput> = {}) {
  return buildYearSnapshot({ ...BASE, ...overrides })
}
function row(data: YearSnapshot, id: SnapshotMetricId) {
  return data.rows.find((item) => item.id === id)!
}
function texts(data: YearSnapshot, id: SnapshotMetricId) {
  return row(data, id).cells.map(cellText)
}
const ND = "no data"

describe("the months", () => {
  it("counts sign-ups in UTC, whatever the machine's time zone", () => {
    // b signed up at 23:30 UTC on 31 Aug: 1 Sep in Madrid, August here.
    expect(texts(snapshot(), "signups")).toEqual([ND, ND, ND, ND, "2", "0", "0", "1", "0", "1", "0", "0"])
  })

  it("prints 0 only once the source has a first record", () => {
    const data = snapshot()

    expect(row(data, "signups").cells[3]).toEqual({ kind: "no_data", note: "First record: 2 May 2026." })
    expect(row(data, "signups").cells[5]).toEqual({ kind: "value", value: 0, atLeast: false, partial: false, note: null })
  })

  it("says the current month is partial, and so is the month a source starts", () => {
    const { cells } = row(snapshot(), "signups")

    expect(cells[4]).toMatchObject({ partial: true, note: "From 2 May 2026, the first record." })
    expect(cells[11]).toMatchObject({ partial: true, note: "Month in progress: up to 26 Dec 2026." })
  })

  it("does not fill months that have not started", () => {
    const data = snapshot({ now: new Date("2026-10-15T00:00:00Z") })

    for (const metric of data.rows) {
      expect(metric.cells[10]).toEqual({ kind: "no_data", note: "The month hasn't started." })
    }
  })
})

describe("what accounts did", () => {
  it("counts each account once a month, and once in the year", () => {
    const data = snapshot()

    expect(texts(data, "created")).toEqual([ND, ND, ND, ND, "1", "0", "0", "0", "0", "1", "0", "0"])
    expect(texts(data, "analysed")).toEqual([ND, ND, ND, ND, ND, ND, "1", "0", "0", "2", "0", "0"])
    expect(row(data, "created").onRecord).toBe(2)
    expect(row(data, "analysed").onRecord).toBe(3)
  })

  it("came back needs activity on a later day than the sign-up", () => {
    const data = snapshot()

    // May: a came back on the 20th. October: b did; c only acted on the day it joined.
    expect(texts(data, "came_back")).toEqual([
      ND, ND, ND, ND, "at least 1", "at least 0", "at least 1", "0", "0", "1", "0", "0",
    ])
    expect(row(data, "came_back").cells[4]).toMatchObject({
      note: expect.stringContaining("Only playlists count until the first stored analysis."),
    })
  })

  it("does not take the sign-up day for a return just past midnight in Madrid", () => {
    const data = snapshot({
      profiles: ok([profile("a", "2026-05-10T21:30:00Z")]),
      playlists: ok([did("a", "2026-05-10T22:30:00Z")]),
      analyses: ok([]),
    })

    expect(texts(data, "came_back")[4]).toBe("at least 0")
  })
})

describe("money", () => {
  it("counts the first payment of each account, courtesy left out", () => {
    const data = snapshot()

    expect(texts(data, "first_payments")).toEqual([ND, ND, ND, ND, ND, ND, ND, "0", "1", "1", "0", "0"])
    expect(row(data, "first_payments").cells[6]).toEqual({
      kind: "no_data",
      note: "Paid plans exist since 12 Aug 2026.",
    })
  })

  it("knows the paying accounts for today only, and keeps courtesy out of PRO+", () => {
    const data = snapshot()

    for (const id of ["paying_pro", "paying_pro_plus", "courtesy"] as const) {
      expect(texts(data, id)).toEqual([...Array(11).fill(ND), "1"])
      expect(row(data, id).cells[11]).toMatchObject({ note: "As of 26 Dec 2026." })
      expect(row(data, id).onRecord).toBeNull()
    }
  })

  it("does not pass January's plans off as December's", () => {
    const data = snapshot({ now: new Date("2027-01-02T09:00:00Z") })

    expect(data.currentMonth).toBeNull()
    expect(texts(data, "paying_pro")).toEqual(Array(12).fill(ND))
    // The rest of the year is complete by then.
    expect(row(data, "signups").cells[11]).toEqual({ kind: "value", value: 0, atLeast: false, partial: false, note: null })
  })

  it("tells a month without checkouts from a month PostHog heard nothing", () => {
    const data = snapshot()

    expect(texts(data, "checkouts_started")).toEqual([
      ND, ND, ND, ND, ND, ND, ND, "2", "0", ND, ND, "3",
    ])
    expect(row(data, "checkouts_started").cells[7]).toMatchObject({
      note: "From 15 Aug 2026, when the event was added. By 1 account.",
    })
  })

  it("has no checkout number, not zeros, when PostHog can't be asked", () => {
    const data = snapshot({ checkouts: null })

    expect(texts(data, "checkouts_started")).toEqual(Array(12).fill(ND))
    expect(row(data, "checkouts_started").onRecord).toBeNull()
    expect(groupedNotes(row(data, "checkouts_started"), data.months)).toEqual([
      "Jan to Jul: no data. The event exists since 15 Aug 2026.",
      "Aug to Dec: no data. PostHog reporting isn't configured here, or it didn't answer.",
    ])
  })
})

describe("AI orderings", () => {
  it("uses the run log once it exists, and the counter as a floor before", () => {
    const data = snapshot()

    expect(texts(data, "ai_orderings")).toEqual([
      ND, ND, ND, ND, ND, ND, ND, "at least 1", ND, ND, "1", "1",
    ])
    expect(texts(data, "ai_fallbacks")).toEqual([...Array(10).fill(ND), "1", "0"])
  })

  it("names the outage in the months it covers, instead of a zero", () => {
    const { cells } = row(snapshot(), "ai_orderings")

    for (const month of [8, 9, 10]) {
      expect(cells[month].note).toContain("down from at least 12 Sep 2026 to 26 Nov 2026")
    }
    expect(cells[7].note).not.toContain("down from")
    expect(cells[11].note).not.toContain("down from")
    expect(cells[6].note).toBe("Smart ordering shipped on 1 Aug 2026.")
  })

  it("does not blame an empty counter for a read that failed", () => {
    const data = snapshot({ runs: down, allowance: down })

    expect(row(data, "ai_orderings").cells[11]).toMatchObject({ kind: "no_data", note: expect.stringContaining("read failed") })
    expect(row(snapshot({ allowance: down }), "ai_orderings").cells[7].note).toContain("couldn't be read")
  })
})

describe("missing and partial reads", () => {
  it("a failed read is unknown in every month it feeds, never zero", () => {
    const data = snapshot({ profiles: down, playlists: down, analyses: down, payments: down })

    for (const id of ["signups", "created", "analysed", "came_back", "first_payments", "paying_pro", "courtesy"] as const) {
      expect(texts(data, id)).toEqual(Array(12).fill(ND))
      expect(row(data, id).onRecord).toBeNull()
    }
  })

  it("an empty product has no zeros either: nothing was recorded", () => {
    const data = snapshot({ profiles: ok([]), playlists: ok([]), analyses: ok([]), payments: ok([]), billingLogSince: null, runs: ok([]), allowance: ok([]), checkouts: [] })

    expect(data.rows.filter((item) => !["paying_pro", "paying_pro_plus", "courtesy"].includes(item.id)).flatMap((item) => item.cells.map(cellText)).every((text) => text === ND)).toBe(true)
  })

  it("a read cut at the ceiling is a floor", () => {
    const data = snapshot({ profiles: { ...BASE.profiles, truncated: true } as SnapshotInput["profiles"] })

    expect(texts(data, "signups")[4]).toBe("at least 2")
  })
})

describe("the screen and the CSV", () => {
  it("say the definition, the source, the start and the limit of every row", () => {
    const data = snapshot()
    const html = renderToStaticMarkup(createElement(YearSnapshotPanel, { snapshot: data }))
      .replace(/&#x27;/g, "'")
    const csv = buildSnapshotCsv(data)

    for (const metric of SNAPSHOT_METRICS) {
      for (const text of [metric.label, metric.definition, metric.source, metric.since, metric.limit]) {
        expect(html).toContain(text)
        expect(csv).toContain(text)
      }
    }
    expect(html).toContain("Dec is still running")
    expect(html).toContain("download the CSV before the year ends")
  })

  it("the CSV has a line per metric and the same number of cells in each", () => {
    const lines = buildSnapshotCsv(snapshot()).split("\n")

    expect(lines).toHaveLength(SNAPSHOT_METRICS.length + 1)
    expect(new Set(lines.map((line) => line.split('","').length))).toEqual(new Set([20]))
    expect(lines[1].startsWith('"Sign-ups","no data","no data","no data","no data","2","0"')).toBe(true)
  })
})

describe("the service", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubEnv("COMP_PRO_PLUS_EMAILS", "owner@example.com,nobody-here@example.com")
    vi.stubEnv("POSTHOG_PERSONAL_API_KEY", "")
    vi.stubEnv("POSTHOG_PROJECT_ID", "")
    fake = createFakeSupabase({
      profiles: Array.from({ length: 1200 }, (_, i) => ({
        id: `p${String(i).padStart(5, "0")}`,
        email: i === 0 ? "owner@example.com" : `person${i}@example.com`,
        created_at: "2026-10-01T00:00:00Z",
        plan: i === 1 ? "pro" : "free",
        plan_status: i === 1 ? "active" : null,
      })),
      playlists: Array.from({ length: 1100 }, (_, i) => ({
        id: `s${String(i).padStart(5, "0")}`,
        user_id: `p${String(i).padStart(5, "0")}`,
        created_at: "2026-10-02T00:00:00Z",
      })),
      analyses: [],
      billing_events: [
        { id: "e1", type: "customer.subscription.updated", profile_id: null, processed_at: "2026-09-01T00:00:00Z" },
        { id: "e2", type: "checkout.session.completed", profile_id: "p00001", processed_at: "2026-10-05T00:00:00Z" },
        { id: "e3", type: "checkout.session.completed", profile_id: null, processed_at: "2026-10-06T00:00:00Z" },
      ],
      feature_usage: [
        { id: "f1", capability: "ai_ordering", period_start: "2026-08-01", used: 1 },
        { id: "f2", capability: "lifecycle_email.welcome", period_start: "2000-01-01", used: 1 },
      ],
      smart_order_runs: [{ id: "r1", created_at: "2026-12-01T00:00:00Z", source: "claude" }],
    })
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  const read = async () => (await import("@/services/year-snapshot-service")).getYearSnapshot(NOW)

  it("reads past PostgREST's 1,000 rows", async () => {
    const data = await read()

    expect(texts(data, "signups")[9]).toBe("1200")
    expect(texts(data, "came_back")[9]).toBe("at least 1100")
  })

  it("dates the billing log from its first row of any type", async () => {
    // September had no payment and the log was already writing: a real zero.
    expect(texts(await read(), "first_payments").slice(7, 10)).toEqual([ND, "0", "1"])
  })

  it("works without PostHog, without calling it", async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal("fetch", fetchMock)

    expect(texts(await read(), "checkouts_started")).toEqual(Array(12).fill(ND))
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("loses only its own rows when a table can't be read", async () => {
    fake.failNext("smart_order_runs", 'relation "public.smart_order_runs" does not exist')
    const data = await read()

    expect(texts(data, "ai_fallbacks")).toEqual(Array(12).fill(ND))
    expect(texts(data, "signups")[9]).toBe("1200")
  })

  it("hands on no email, name or id: not in the report, the CSV or the logs", async () => {
    fake.failNext("analyses", "boom")
    const data = await read()
    const everything = [
      JSON.stringify(data),
      buildSnapshotCsv(data),
      renderToStaticMarkup(createElement(YearSnapshotPanel, { snapshot: data })),
      JSON.stringify([log.logInfo.mock.calls, log.logWarn.mock.calls, log.logError.mock.calls]),
    ].join("\n")

    expect(everything).not.toMatch(/@/)
    expect(everything).not.toContain("p00001")
    expect(texts(data, "courtesy")[11]).toBe("1")
  })
})

describe("the PostHog question", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  async function ask(response: Response) {
    vi.stubEnv("POSTHOG_PERSONAL_API_KEY", "phx_test")
    vi.stubEnv("POSTHOG_PROJECT_ID", "1")
    const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => response)
    vi.stubGlobal("fetch", fetchMock)
    const { fetchMonthlyCheckouts } = await import("@/lib/backstage/posthog-reporting")
    const rows = await fetchMonthlyCheckouts(2026)

    return { rows, query: JSON.parse(String(fetchMock.mock.calls[0]![1].body)).query.query as string }
  }

  it("groups by UTC month and returns counts, never a distinct id", async () => {
    const { rows, query } = await ask(Response.json({ results: [["2026-12", "3", 2, 40]] }))

    expect(query).toContain("toTimeZone(timestamp, 'UTC')")
    expect(query).toContain("'2027-01-01 00:00:00'")
    expect(query).toContain("uniqIf(distinct_id")
    expect(rows).toEqual([{ month: "2026-12", started: 3, accounts: 2, otherServerEvents: 40 }])
  })

  it("is null when PostHog fails", async () => {
    expect((await ask(new Response("no", { status: 500 }))).rows).toBeNull()
  })
})

describe("only admins reach it", () => {
  afterEach(() => vi.unstubAllEnvs())

  it.each([
    [null, /REDIRECT .*\/login/],
    [{ id: "w1", email: "dj@example.com" }, /REDIRECT .*\/dashboard/],
  ])("sends %o away before reading anything", async (user, where) => {
    vi.stubEnv("BACKSTAGE_ADMIN_EMAILS", "admin@example.com")
    withAuth.mockResolvedValue({ user })
    fake = createFakeSupabase({})
    const { default: Page } = await import("@/app/(en)/backstage/year-2026/page")

    await expect(Page()).rejects.toThrow(where)
    expect(fake.log).toEqual([])
  })

  it("is read from its own page and nowhere else, and has its tab", () => {
    const callers: string[] = []

    function walk(dir: string) {
      for (const entry of readdirSync(dir)) {
        const path = join(dir, entry)
        if (statSync(path).isDirectory()) walk(path)
        else if (/\.tsx?$/.test(entry) && readFileSync(path, "utf8").includes("getYearSnapshot(")) {
          callers.push(relative(ROOT, path))
        }
      }
    }

    walk(join(ROOT, "app"))
    walk(join(ROOT, "components"))

    expect(callers).toEqual(["app/(en)/backstage/year-2026/page.tsx"])
    expect(readFileSync(join(ROOT, "app/(en)/backstage/BackstageNav.tsx"), "utf8")).toContain("/backstage/year-2026")
  })
})
