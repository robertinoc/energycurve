import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

/**
 * GET /api/backstage/analytics/summary — the one backstage route that had no
 * route-level test. The other three (users/[id], users/[id]/message,
 * privacy-requests/[id]) are probed in `backstage-rbac`, `backstage-write-guards`
 * and `backstage-privacy-requests`. This one only reads, but what it reads is
 * product analytics, so the same boundary applies: anonymous and signed-in DJs
 * get the same 401, and PostHog is never queried for them.
 */

let sessionUser: { id: string; email: string } | null = null

const getBackstageAnalyticsSummary = vi.fn()
const isPostHogReportingConfigured = vi.fn<() => boolean>()
const logError = vi.fn()

class FakeUpstreamError extends Error {}

vi.mock("@workos-inc/authkit-nextjs", () => ({
  withAuth: async () => ({ user: sessionUser }),
}))
vi.mock("@/lib/backstage/posthog-reporting", () => ({
  getBackstageAnalyticsSummary: (...args: unknown[]) =>
    getBackstageAnalyticsSummary(...args),
  isPostHogReportingConfigured: () => isPostHogReportingConfigured(),
  PostHogUpstreamError: FakeUpstreamError,
}))
vi.mock("@/lib/observability/logger", () => ({
  logError: (...args: unknown[]) => logError(...args),
  logInfo: vi.fn(),
  logWarn: vi.fn(),
}))

const { NextRequest } = await import("next/server")
const { GET } = await import("@/app/api/backstage/analytics/summary/route")

const ADMIN = "admin@energycurve.app"
const DJ = "dj@example.com"
const ORIGIN = "https://backstage.energycurve.app"

function request(query = "") {
  return new NextRequest(`${ORIGIN}/api/backstage/analytics/summary${query}`)
}

const originalAllowlist = process.env.BACKSTAGE_ADMIN_EMAILS

beforeEach(() => {
  vi.clearAllMocks()
  process.env.BACKSTAGE_ADMIN_EMAILS = ADMIN
  sessionUser = { id: "workos-admin", email: ADMIN }
  isPostHogReportingConfigured.mockReturnValue(true)
  getBackstageAnalyticsSummary.mockResolvedValue({ visitors: 3 })
})

afterEach(() => {
  if (originalAllowlist === undefined) {
    delete process.env.BACKSTAGE_ADMIN_EMAILS
  } else {
    process.env.BACKSTAGE_ADMIN_EMAILS = originalAllowlist
  }
})

describe("GET /api/backstage/analytics/summary", () => {
  it("refuses anonymous and non-admin callers alike, without querying PostHog", async () => {
    sessionUser = null
    const anonymous = await GET(request())

    sessionUser = { id: "workos-dj", email: DJ }
    const signedIn = await GET(request())

    expect(anonymous.status).toBe(401)
    expect(signedIn.status).toBe(401)
    expect(await anonymous.json()).toEqual(await signedIn.json())
    expect(getBackstageAnalyticsSummary).not.toHaveBeenCalled()
  })

  it("answers configured:false when PostHog reporting is not set up", async () => {
    isPostHogReportingConfigured.mockReturnValue(false)

    const response = await GET(request())

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ configured: false })
    expect(getBackstageAnalyticsSummary).not.toHaveBeenCalled()
  })

  it("passes a known period through and falls back to 7d for anything else", async () => {
    await GET(request("?period=30d"))
    await GET(request("?period=drop-table"))
    await GET(request())

    expect(getBackstageAnalyticsSummary.mock.calls.map((call) => call[0])).toEqual(
      ["30d", "7d", "7d"]
    )
  })

  it("returns the summary to an admin", async () => {
    const response = await GET(request())

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      configured: true,
      summary: { visitors: 3 },
    })
  })

  it("answers 502 when PostHog fails upstream, and 500 otherwise, without leaking the error", async () => {
    getBackstageAnalyticsSummary.mockRejectedValueOnce(
      new FakeUpstreamError("posthog said 503 with secret detail")
    )
    const upstream = await GET(request())

    getBackstageAnalyticsSummary.mockRejectedValueOnce(new Error("boom detail"))
    const internal = await GET(request())

    expect(upstream.status).toBe(502)
    expect(internal.status).toBe(500)
    expect(JSON.stringify(await upstream.json())).not.toContain("secret detail")
    expect(JSON.stringify(await internal.json())).not.toContain("boom detail")
    expect(logError).toHaveBeenCalledTimes(2)
  })
})
