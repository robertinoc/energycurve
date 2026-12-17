import { beforeEach, describe, expect, it, vi } from "vitest"

import { parseCspReports, routeShape } from "@/lib/http/csp-report"

/**
 * Finding S-04: the CSP was served in Report-Only with nowhere to report to.
 *
 * Three things are pinned here. The header names an endpoint (otherwise the
 * fix is a route nobody posts to). The endpoint reads both report formats
 * browsers send. And what it keeps is the route shape and the blocked origin —
 * never a share token, a query string, an IP or a user agent — because a log of
 * CSP violations is a log of which pages people visited, and the `/c/[token]`
 * path is itself a working link to someone's set.
 */

const logWarn = vi.fn()

vi.mock("@/lib/observability/logger", () => ({
  logError: vi.fn(),
  logInfo: vi.fn(),
  logWarn: (...args: unknown[]) => logWarn(...args),
}))

const { POST } = await import("@/app/api/csp-report/route")
const nextConfig = (await import("@/next.config")).default

beforeEach(() => {
  vi.clearAllMocks()
})

const TOKEN = "eyJwIjoiMTIzIn0.c2lnbmF0dXJlLXNlY3JldA"

describe("routeShape", () => {
  it("replaces the share token, whatever it looks like", () => {
    expect(routeShape(`https://energycurve.app/c/${TOKEN}?utm=x#frag`)).toBe("/c/:token")
    expect(routeShape("https://energycurve.app/c/short")).toBe("/c/:token")
  })

  it("replaces uuids and numbers, and keeps the words", () => {
    expect(
      routeShape(
        "https://energycurve.app/dashboard/playlists/11111111-2222-4333-8444-555555555555/analysis"
      )
    ).toBe("/dashboard/playlists/:id/analysis")
    expect(routeShape("https://energycurve.app/es/blog/how-to-plan-a-warm-up-set")).toBe(
      "/es/blog/how-to-plan-a-warm-up-set"
    )
  })

  it("says unknown rather than guessing at a non-URL", () => {
    expect(routeShape("not a url")).toBe("unknown")
  })
})

describe("parseCspReports", () => {
  it("reads the report-uri format and keeps only the origin of what was blocked", () => {
    const [violation] = parseCspReports({
      "csp-report": {
        "document-uri": `https://energycurve.app/c/${TOKEN}`,
        "violated-directive": "script-src-elem",
        "effective-directive": "script-src-elem",
        "blocked-uri": "https://cdn.example.com/lib.js?session=abc123",
        "source-file": "https://energycurve.app/_next/static/chunk.js",
        "line-number": 12,
        "script-sample": "alert(document.cookie)",
        disposition: "report",
      },
    })

    expect(violation).toEqual({
      directive: "script-src-elem",
      blocked: "https://cdn.example.com",
      page: "/c/:token",
      disposition: "report",
    })
    expect(JSON.stringify(violation)).not.toContain(TOKEN)
    expect(JSON.stringify(violation)).not.toContain("abc123")
    expect(JSON.stringify(violation)).not.toContain("cookie")
  })

  it("reads the Reporting API format", () => {
    const violations = parseCspReports([
      {
        type: "csp-violation",
        url: "https://energycurve.app/pricing",
        user_agent: "Mozilla/5.0 something identifying",
        body: {
          documentURL: "https://energycurve.app/pricing",
          effectiveDirective: "img-src",
          blockedURL: "https://images.example.org/x.png",
          disposition: "report",
        },
      },
      { type: "deprecation", body: { id: "x" } },
    ])

    expect(violations).toEqual([
      {
        directive: "img-src",
        blocked: "https://images.example.org",
        page: "/pricing",
        disposition: "report",
      },
    ])
  })

  it("keeps browser keywords for inline and eval", () => {
    const [violation] = parseCspReports({
      "csp-report": {
        "document-uri": "https://energycurve.app/",
        "violated-directive": "script-src 'self'",
        "blocked-uri": "inline",
      },
    })

    expect(violation.blocked).toBe("inline")
    expect(violation.directive).toBe("script-src")
    expect(violation.disposition).toBe("unknown")
  })

  it("drops what a browser extension caused, which no policy edit can fix", () => {
    expect(
      parseCspReports({
        "csp-report": {
          "document-uri": "https://energycurve.app/",
          "violated-directive": "script-src",
          "blocked-uri": "chrome-extension://abcdef/inject.js",
        },
      })
    ).toEqual([])
  })

  it("logs at most five from one post", () => {
    const many = Array.from({ length: 50 }, () => ({
      type: "csp-violation",
      body: {
        documentURL: "https://energycurve.app/",
        effectiveDirective: "img-src",
        blockedURL: "https://x.example/a.png",
      },
    }))

    expect(parseCspReports(many)).toHaveLength(5)
  })

  it("returns nothing, rather than throwing, for anything else", () => {
    expect(parseCspReports(null)).toEqual([])
    expect(parseCspReports("csp")).toEqual([])
    expect(parseCspReports({ "csp-report": "x" })).toEqual([])
  })
})

describe("POST /api/csp-report", () => {
  function post(body: string, headers: Record<string, string> = {}) {
    return new Request("https://energycurve.app/api/csp-report", {
      method: "POST",
      headers: { "content-type": "application/csp-report", ...headers },
      body,
    })
  }

  it("logs each violation as csp.violation and answers 204", async () => {
    const response = await POST(
      post(
        JSON.stringify({
          "csp-report": {
            "document-uri": `https://energycurve.app/c/${TOKEN}`,
            "effective-directive": "connect-src",
            "blocked-uri": "https://tracker.example/collect",
          },
        })
      )
    )

    expect(response.status).toBe(204)
    expect(logWarn).toHaveBeenCalledWith("csp.violation", {
      directive: "connect-src",
      blocked: "https://tracker.example",
      page: "/c/:token",
      disposition: "unknown",
    })
  })

  it("refuses a body that is not JSON", async () => {
    expect((await POST(post("not json"))).status).toBe(400)
    expect(logWarn).not.toHaveBeenCalled()
  })

  it("refuses a body bigger than a report", async () => {
    expect((await POST(post("x".repeat(20_000)))).status).toBe(413)
    expect(logWarn).not.toHaveBeenCalled()
  })
})

describe("the header points at the endpoint", () => {
  async function headerValue(key: string): Promise<string | undefined> {
    const rules = (await nextConfig.headers?.()) ?? []
    const site = rules.find((rule) => rule.source === "/:path*" && !rule.has)

    return site?.headers.find((header) => header.key === key)?.value
  }

  it("names /api/csp-report in report-uri and declares the report-to group", async () => {
    const policy = await headerValue("Content-Security-Policy-Report-Only")
    const endpoints = await headerValue("Reporting-Endpoints")

    expect(policy).toMatch(/report-uri \/api\/csp-report(;|$)/)

    const group = policy?.match(/report-to ([\w-]+)/)?.[1]

    expect(group).toBeDefined()
    expect(endpoints).toBe(`${group}="/api/csp-report"`)
  })
})
