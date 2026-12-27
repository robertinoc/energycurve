import { readFileSync } from "node:fs"

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { createFakeSupabase, type FakeSupabase } from "./helpers/supabase-fake"

/** How many paid in a month that is over: written by a cron, read by Year. */

let fake: FakeSupabase

const log = vi.hoisted(() => ({ logInfo: vi.fn(), logError: vi.fn(), logWarn: vi.fn() }))
vi.mock("@/lib/supabase/server", () => ({ getSupabaseAdminClient: () => fake }))
vi.mock("@/lib/observability/logger", () => log)

const { keepMonthlyPlanCounts, readMonthlyPlanCounts } = await import(
  "@/services/monthly-plan-counts-service"
)
const { GET } = await import("@/app/api/cron/monthly-counts/route")

const SECRET = "cron_secret_value_for_tests"
const profile = (id: string, plan: string, plan_status: string | null) => ({
  id,
  email: `${id}@example.com`,
  plan,
  plan_status,
})
const call = (authorization?: string) =>
  GET(
    new Request("https://energycurve.app/api/cron/monthly-counts", {
      headers: authorization ? { authorization } : {},
    })
  )

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubEnv("CRON_SECRET", SECRET)
  vi.stubEnv("COMP_PRO_PLUS_EMAILS", "gift@example.com")
  fake = createFakeSupabase({
    profiles: [
      profile("a", "pro", "active"),
      profile("b", "pro", "past_due"),
      profile("c", "pro", "canceled"),
      profile("d", "pro_plus", "active"),
      profile("gift", "pro_plus", "active"),
      profile("e", "free", null),
    ],
    monthly_plan_counts: [],
  })
})
afterEach(() => vi.unstubAllEnvs())

describe("the count", () => {
  it("is the same split the Paying card uses, under the UTC month", async () => {
    // 23:30 in UTC, already 1 February in Madrid.
    await keepMonthlyPlanCounts(new Date("2027-01-31T23:30:00Z"))

    expect(fake.tables.monthly_plan_counts).toEqual([
      {
        month: "2027-01-01",
        taken_at: "2027-01-31T23:30:00.000Z",
        paying_pro: 2,
        paying_pro_plus: 1,
        courtesy: 1,
      },
    ])
  })

  it("keeps one row a month: the last run wins, and the month before stays", async () => {
    await keepMonthlyPlanCounts(new Date("2027-01-30T23:30:00Z"))
    fake.tables.profiles!.push(profile("f", "pro", "active"))
    await keepMonthlyPlanCounts(new Date("2027-01-31T23:30:00Z"))
    await keepMonthlyPlanCounts(new Date("2027-01-31T23:31:00Z"))
    await keepMonthlyPlanCounts(new Date("2027-02-01T23:30:00Z"))

    expect(await readMonthlyPlanCounts()).toMatchObject({
      available: true,
      rows: [
        { month: "2027-01", takenAt: "2027-01-31T23:31:00.000Z", pro: 3, proPlus: 1, courtesy: 1 },
        { month: "2027-02", pro: 3 },
      ],
    })
  })

  it("writes nothing when the accounts can't be read", async () => {
    fake.failNext("profiles", "boom")

    await expect(keepMonthlyPlanCounts()).rejects.toMatchObject({ message: "boom" })
    expect(fake.tables.monthly_plan_counts).toEqual([])
  })

  it("is unavailable, not empty, before migration 0042", async () => {
    fake.failNext("monthly_plan_counts", 'relation "public.monthly_plan_counts" does not exist')

    expect(await readMonthlyPlanCounts()).toEqual({ available: false })
  })
})

describe("the cron", () => {
  it("refuses without the secret, with a wrong one and when none is configured", async () => {
    expect((await call()).status).toBe(401)
    expect((await call("Bearer nope")).status).toBe(401)
    expect((await call(SECRET)).status).toBe(401)
    vi.stubEnv("CRON_SECRET", "")
    expect((await call("Bearer ")).status).toBe(503)
    expect(fake.log).toEqual([])
  })

  it("answers with the month and no number", async () => {
    const response = await call(`Bearer ${SECRET}`)

    expect(response.status).toBe(200)
    expect(Object.keys(await response.json())).toEqual(["ok", "month"])
  })

  it("answers 500 and logs it when the row can't be written", async () => {
    fake.failNext("monthly_plan_counts", "no table")

    expect((await call(`Bearer ${SECRET}`)).status).toBe(500)
    expect(log.logError).toHaveBeenCalledWith("monthly_counts.failed", expect.anything())
  })

  it("runs every day: Vercel doesn't retry a missed one", () => {
    const { crons } = JSON.parse(readFileSync("vercel.json", "utf8")) as {
      crons: Array<{ path: string; schedule: string }>
    }

    expect(crons.find(({ path }) => path === "/api/cron/monthly-counts")?.schedule).toBe("0 23 * * *")
  })
})

describe("the table", () => {
  it("has counts and a date, and nothing about a person", () => {
    const sql = readFileSync("supabase/migrations/0042_monthly_plan_counts.sql", "utf8")
      .replace(/^\s*--.*$/gm, "")

    expect(sql).not.toMatch(/email|profile|user|name/i)
  })
})
