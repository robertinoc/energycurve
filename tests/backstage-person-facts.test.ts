import { afterEach, describe, expect, it, vi } from "vitest"

import {
  fetchBackstagePersonFacts,
  PERSON_FACTS_ROW_LIMIT,
} from "@/lib/backstage/posthog-reporting"

vi.mock("@/lib/observability/logger", () => ({ logError: vi.fn(), logInfo: vi.fn(), logWarn: vi.fn() }))

/** Against a fake PostHog: this pins the question asked and the parsing. */

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

function answerWith(results: unknown[][]) {
  vi.stubEnv("POSTHOG_PERSONAL_API_KEY", "phx_test")
  vi.stubEnv("POSTHOG_PROJECT_ID", "1")
  const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () =>
    Response.json({ results })
  )
  vi.stubGlobal("fetch", fetchMock)

  return () => JSON.parse(String(fetchMock.mock.calls[0]![1].body)).query.query as string
}

const person = (index: number) => [[`id-${index}`], "es", null, null]

describe("fetchBackstagePersonFacts", () => {
  it("says its own limit, so PostHog's default of 100 does not apply", async () => {
    const query = answerWith(Array.from({ length: 150 }, (_, index) => person(index)))

    const { facts, truncated } = await fetchBackstagePersonFacts()

    expect(query()).toContain(`LIMIT ${PERSON_FACTS_ROW_LIMIT}`)
    expect(PERSON_FACTS_ROW_LIMIT).toBeGreaterThan(100)
    expect(facts.size).toBe(150)
    expect(facts.get("id-149")?.countryCode).toBe("ES")
    expect(truncated).toBe(false)
  })

  it("says when the limit was reached", async () => {
    answerWith(Array.from({ length: PERSON_FACTS_ROW_LIMIT }, (_, index) => person(index)))

    expect((await fetchBackstagePersonFacts()).truncated).toBe(true)
  })

  it("is empty and not truncated when reporting is not configured", async () => {
    vi.stubEnv("POSTHOG_PERSONAL_API_KEY", "")
    vi.stubEnv("POSTHOG_PROJECT_ID", "")

    const { facts, truncated } = await fetchBackstagePersonFacts()

    expect(facts.size).toBe(0)
    expect(truncated).toBe(false)
  })
})
