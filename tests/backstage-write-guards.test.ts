import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

/**
 * Every backstage endpoint that writes carries the same preamble — and the
 * file list is read from disk, not written down here.
 *
 * Why the list is read and not written: S-12 was closed in September as "the
 * origin check lives in one module and all three endpoints use it". Three was
 * true that day. Then `users/[id]/message` arrived — the endpoint that emails a
 * customer from the panel — without the origin check, without the uuid check,
 * and nothing noticed, because the test that proved S-12 named its routes. A
 * test that enumerates its subjects only guards the subjects someone remembered
 * to enumerate. Found on 16/12/2026 while confirming the closed findings of the
 * September audit; `docs/security/remediation-register.md`, §6.
 *
 * The second half drives the message route itself, because a check that reads
 * source text proves the call is there and not that it is in the right place.
 */

const BACKSTAGE_API = join(process.cwd(), "app/api/backstage")
const WRITE_METHODS = /export\s+(?:async\s+)?function\s+(POST|PUT|PATCH|DELETE)\b/g

function routeFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry)

    if (statSync(path).isDirectory()) {
      return routeFiles(path)
    }

    return entry === "route.ts" ? [path] : []
  })
}

/**
 * Comments removed before matching. This repo has already been fooled twice by
 * a check that found its keyword inside the comment explaining the keyword
 * (`tests/workflow-integrity.test.ts`, `tests/compliance-claims.test.ts`), and
 * the message route's docblock names `isTrustedOrigin` on purpose.
 */
function code(path: string): string {
  return readFileSync(path, "utf8")
    // Not preceded by a slash: `https://*.vercel.com` in the CSP opens a
    // "comment" otherwise, and swallows the code after it.
    .replace(/(^|[^/])\/\*[\s\S]*?\*\//g, "$1")
    .replace(/(^|[^:"'`])\/\/.*$/gm, "$1")
}

const writers = routeFiles(BACKSTAGE_API).filter((path) =>
  [...readFileSync(path, "utf8").matchAll(WRITE_METHODS)].length > 0
)

describe("every backstage route that writes", () => {
  it("found the writers, so the checks below are not vacuous", () => {
    // users/[id] (PATCH, DELETE), users/[id]/message (POST),
    // privacy-requests/[id] (PATCH). A new one raises this and is welcome to.
    expect(writers.length).toBeGreaterThanOrEqual(3)
  })

  it.each(writers.map((path) => relative(process.cwd(), path)))(
    "%s checks the origin and the write limit in every write handler",
    (path) => {
      const source = code(join(process.cwd(), path))
      const handlers = [...source.matchAll(WRITE_METHODS)].length

      // Once per handler, not once per file: users/[id] has two handlers and a
      // check in only one of them would still put the string in the file.
      const originChecks = source.match(/isTrustedOrigin\(request\)/g)?.length ?? 0
      const limits = source.match(/limitBackstageWrite\(session\)/g)?.length ?? 0

      expect(originChecks, `${path}: origin checks`).toBe(handlers)
      expect(limits, `${path}: write limits`).toBe(handlers)
    }
  )
})

// --- The message route, driven --------------------------------------------

let sessionUser: { id: string; email: string } | null = null

const sendBackstageMessage = vi.fn()
const consumeRateLimit = vi.fn()

vi.mock("@workos-inc/authkit-nextjs", () => ({
  withAuth: async () => ({ user: sessionUser }),
}))
vi.mock("@/services/backstage-service", () => ({
  sendBackstageMessage: (...args: unknown[]) => sendBackstageMessage(...args),
}))
vi.mock("@/services/rate-limit-service", () => ({
  consumeRateLimit: (...args: unknown[]) => consumeRateLimit(...args),
}))
vi.mock("@/lib/observability/logger", () => ({
  logError: vi.fn(),
  logInfo: vi.fn(),
  logWarn: vi.fn(),
}))

const { POST } = await import("@/app/api/backstage/users/[id]/message/route")

const ADMIN = "admin@energycurve.app"
const TARGET_ID = "11111111-2222-4333-8444-555555555555"
const ORIGIN = "https://backstage.energycurve.app"

function post(
  id = TARGET_ID,
  headers: Record<string, string> = { origin: ORIGIN },
  body: unknown = { subject: "Hola", body: "Un mensaje." }
) {
  return [
    new Request(`${ORIGIN}/api/backstage/users/${id}/message`, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
    }) as never,
    { params: Promise.resolve({ id }) },
  ] as const
}

const originalAllowlist = process.env.BACKSTAGE_ADMIN_EMAILS

beforeEach(() => {
  vi.clearAllMocks()
  process.env.BACKSTAGE_ADMIN_EMAILS = ADMIN
  sessionUser = { id: "workos-admin", email: ADMIN }
  sendBackstageMessage.mockResolvedValue({ sent: true })
  consumeRateLimit.mockResolvedValue({ allowed: true, retryAfterMs: 0 })
})

afterEach(() => {
  if (originalAllowlist === undefined) {
    delete process.env.BACKSTAGE_ADMIN_EMAILS
  } else {
    process.env.BACKSTAGE_ADMIN_EMAILS = originalAllowlist
  }
})

describe("POST /api/backstage/users/[id]/message", () => {
  it("sends, for an admin on the panel's own origin", async () => {
    const response = await POST(...post())

    expect(response.status).toBe(200)
    expect(sendBackstageMessage).toHaveBeenCalledWith(
      TARGET_ID,
      "Hola",
      "Un mensaje.",
      ADMIN
    )
  })

  it("refuses a cross-site post before anything is sent or counted", async () => {
    const response = await POST(...post(TARGET_ID, { origin: "https://evil.example" }))

    expect(response.status).toBe(403)
    expect(sendBackstageMessage).not.toHaveBeenCalled()
    expect(consumeRateLimit).not.toHaveBeenCalled()
  })

  it("refuses a malformed id as 'no such user', without reaching the service", async () => {
    const response = await POST(...post("not-a-uuid"))

    expect(response.status).toBe(404)
    expect(sendBackstageMessage).not.toHaveBeenCalled()
  })

  it("answers 429 with Retry-After once the admin has spent the window", async () => {
    consumeRateLimit.mockResolvedValue({ allowed: false, retryAfterMs: 61_500 })

    const response = await POST(...post())

    expect(response.status).toBe(429)
    expect(response.headers.get("Retry-After")).toBe("62")
    expect(sendBackstageMessage).not.toHaveBeenCalled()
  })

  it("keys the limit by the WorkOS id, so the bucket row holds no address", async () => {
    await POST(...post())

    const [{ key }] = consumeRateLimit.mock.calls[0] as [{ key: string }]

    expect(key).toBe("backstage-write:workos-admin")
    expect(key).not.toContain("@")
  })

  it("still refuses a signed-in non-admin first", async () => {
    sessionUser = { id: "workos-dj", email: "dj@example.com" }

    const response = await POST(...post())

    expect(response.status).toBe(401)
    expect(consumeRateLimit).not.toHaveBeenCalled()
    expect(sendBackstageMessage).not.toHaveBeenCalled()
  })
})
