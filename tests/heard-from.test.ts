import { readFileSync } from "node:fs"
import path from "node:path"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"

import { beforeEach, describe, expect, it, vi } from "vitest"

import { HeardFromPanel } from "@/app/(en)/backstage/HeardFromPanel"
import { summarizeHeardFrom } from "@/lib/backstage/heard-from"
import { getLegalCopy } from "@/lib/content/legal-copy"
import { HEARD_FROM_OPTIONS, isHeardFrom, neverAsked } from "@/lib/product/heard-from"

import { createFakeSupabase, type FakeSupabase } from "./helpers/supabase-fake"

/** «How did you find EnergyCurve?» (migration 0041). */

let fake: FakeSupabase

vi.mock("@/lib/supabase/server", () => ({ getSupabaseAdminClient: () => fake }))
vi.mock("@/lib/observability/logger", () => ({ logError: vi.fn(), logInfo: vi.fn(), logWarn: vi.fn() }))

const { answerHeardFrom, claimHeardFrom } = await import("@/services/heard-from-service")
const { buildAccountExport } = await import("@/services/data-export-service")

const unasked = (id: string) => ({
  id,
  email: `${id}@example.com`,
  created_at: "2026-04-01T00:00:00.000Z",
  heard_from: null,
  heard_from_shown_at: null,
  heard_from_answered_at: null,
})

beforeEach(() => {
  fake = createFakeSupabase({ profiles: [unasked("me"), unasked("other")] })
})

describe("once per account", () => {
  it("shows it to the first call only, and only on my row", async () => {
    expect(await claimHeardFrom("me")).toBe(true)
    expect(await claimHeardFrom("me")).toBe(false)
    expect((await buildAccountExport("other"))?.account.heardFrom).toBeNull()
  })

  it("keeps the first answer", async () => {
    await claimHeardFrom("me")

    expect(await answerHeardFrom("me", "instagram", new Date("2026-12-27T00:00:00Z"))).toBe(true)
    expect(await answerHeardFrom("me", "google")).toBe(false)
    expect((await buildAccountExport("me"))?.account.heardFrom).toMatchObject({
      answer: "instagram",
      answeredAt: "2026-12-27T00:00:00.000Z",
    })
  })

  it("asks nobody before the migration: the row has no column", () => {
    expect(neverAsked({ id: "me" })).toBe(false)
    expect(neverAsked(unasked("me"))).toBe(true)
  })
})

describe("the list", () => {
  it("is the same in the code and in the migration, and takes nothing else", () => {
    const sql = readFileSync(
      path.join(process.cwd(), "supabase/migrations/0041_profile_heard_from.sql"),
      "utf8"
    )
    const inCheck = /heard_from in\s*\(([^)]*)\)/.exec(sql)![1]!
    expect([...inCheck.matchAll(/'([a-z]+)'/g)].map((match) => match[1])).toEqual([...HEARD_FROM_OPTIONS])
    expect(isHeardFrom("tiktok")).toBe(false)
  })
})

describe("what the backstage counts", () => {
  const user = (id: string, createdAt: string, plan: "free" | "pro" = "free") => ({ id, createdAt, plan })
  const row = (id: string, shown: string | null, answer: string | null = null) => ({
    id,
    heard_from: answer,
    heard_from_shown_at: shown,
    heard_from_answered_at: answer ? shown : null,
  })

  const summary = summarizeHeardFrom(
    [
      user("old", "2026-01-01T00:00:00Z"),
      user("old-pro", "2026-02-01T00:00:00Z", "pro"),
      user("new", "2026-12-28T00:00:00Z"),
      user("unseen", "2026-12-29T00:00:00Z"),
    ],
    [
      row("old", "2026-12-27T00:00:00Z", "google"),
      row("old-pro", "2026-12-28T00:00:00Z", "friend"),
      row("new", "2026-12-29T00:00:00Z"),
      row("unseen", null),
      row("out-of-period", "2026-12-27T00:00:00Z", "ai"),
    ]
  )

  it("splits new from existing at the first showing, and cuts paying across them", () => {
    expect(summary.since).toBe("2026-12-27T00:00:00Z")
    expect(summary.groups).toEqual({
      fresh: { saw: 1, answered: 0 },
      existing: { saw: 2, answered: 2 },
      paying: { saw: 1, answered: 1 },
    })
    expect(summary.byAnswer.find((entry) => entry.answer === "friend")).toMatchObject({
      existing: 1,
      paying: 1,
    })
  })

  it("prints counts and no percentage under 20", () => {
    const html = renderToStaticMarkup(createElement(HeardFromPanel, { summary }))

    expect(html).toContain("2 / 2")
    expect(html).not.toContain("%")
  })

  it("says it has no data rather than showing zeros", () => {
    const html = renderToStaticMarkup(createElement(HeardFromPanel, { summary: null }))

    expect(html).toContain("could not be read")
    expect(html).not.toContain("0 / 0")
  })
})

describe("the policy goes out with the question", () => {
  it.each([
    ["en", "how you found EnergyCurve", "legitimate interest in knowing which channels"],
    ["es", "cómo conociste EnergyCurve", "interés legítimo en saber qué canales"],
  ] as const)("says what is kept and why, in %s", (locale, what, why) => {
    const text = JSON.stringify(getLegalCopy(locale, "privacy"))

    expect(text).toContain(what)
    expect(text).toContain(why)
  })
})
