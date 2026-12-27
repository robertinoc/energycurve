import { readFileSync } from "node:fs"
import { join } from "node:path"

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { resolveAuthRoute } from "@/lib/auth/auth-routing"

/**
 * The backstage page guard (lib/backstage/guard.ts), which nothing exercised
 * before lote 16/12 — the layout tests only checked that the layout *calls* it.
 *
 * The behaviour pinned here is the one docs/runbooks/backstage-acceso.md
 * describes: anonymous → login with returnTo, signed-in non-admin → silently to
 * the dashboard (and a warning in the logs), admin → through. Redirects are
 * absolute against the main origin, because on backstage.energycurve.app a
 * relative /dashboard would be rewritten to /backstage/dashboard.
 */

const withAuth = vi.fn()
const logWarn = vi.fn()

vi.mock("@workos-inc/authkit-nextjs", () => ({ withAuth: () => withAuth() }))
vi.mock("@/lib/observability/logger", () => ({
  logWarn: (...args: unknown[]) => logWarn(...args),
  logInfo: vi.fn(),
  logError: vi.fn(),
}))
vi.mock("@/lib/auth/workos-runtime", () => ({ logWorkOSRuntimeError: vi.fn() }))
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`)
  },
}))

const { requireBackstageSession, getBackstageApiSession } = await import(
  "@/lib/backstage/guard"
)

const ADMIN = "admin@example.com"
const MAIN = "https://energycurve.app"

let nextId = 0
const ids = new Map<string, string>()
/** Ids deliberately unrelated to the address, so a log check can tell them apart. */
const user = (email: string) => {
  if (!ids.has(email)) ids.set(email, `user_${String(++nextId).padStart(4, "0")}`)
  return { id: ids.get(email)!, email }
}

beforeEach(() => {
  vi.stubEnv("BACKSTAGE_ADMIN_EMAILS", ADMIN)
  vi.stubEnv("NEXT_PUBLIC_WORKOS_REDIRECT_URI", `${MAIN}/callback`)
  withAuth.mockReset()
  logWarn.mockReset()
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("requireBackstageSession", () => {
  it("lets an allowlisted admin through, whatever the case of the address", async () => {
    withAuth.mockResolvedValue({ user: user("Admin@Example.com") })

    await expect(requireBackstageSession()).resolves.toEqual({
      email: "Admin@Example.com",
      workosUserId: user("Admin@Example.com").id,
    })
    expect(logWarn).not.toHaveBeenCalled()
  })

  it("sends a signed-in non-admin to the dashboard, silently, on the main origin", async () => {
    withAuth.mockResolvedValue({ user: user("dj@example.com") })

    await expect(requireBackstageSession()).rejects.toThrow(
      `REDIRECT ${MAIN}/dashboard`
    )
  })

  it("does not tell the non-admin the panel exists: no error page, no login, no returnTo", async () => {
    withAuth.mockResolvedValue({ user: user("dj@example.com") })

    const error = await requireBackstageSession().catch((e: Error) => e)
    expect(String(error)).not.toMatch(/login|returnTo|backstage|403|forbidden/i)
  })

  it("leaves a record of the attempt, with the user id and not the email", async () => {
    withAuth.mockResolvedValue({ user: user("dj@example.com") })

    await requireBackstageSession().catch(() => {})
    expect(logWarn).toHaveBeenCalledWith("backstage.non_admin_attempt", {
      workosUserId: user("dj@example.com").id,
    })
    expect(JSON.stringify(logWarn.mock.calls)).not.toContain("dj@example.com")
  })

  it("sends an anonymous visitor to login with returnTo back to the panel", async () => {
    withAuth.mockResolvedValue({ user: null })

    await expect(requireBackstageSession()).rejects.toThrow(
      `REDIRECT ${MAIN}/login?returnTo=%2Fbackstage`
    )
  })

  it("treats a failed auth check like no session, not like an admin", async () => {
    withAuth.mockRejectedValue(new Error("WorkOS down"))

    await expect(requireBackstageSession()).rejects.toThrow(
      `REDIRECT ${MAIN}/login?returnTo=%2Fbackstage`
    )
  })
})

describe("getBackstageApiSession", () => {
  it("answers null for a non-admin instead of redirecting (the route returns the status)", async () => {
    withAuth.mockResolvedValue({ user: user("dj@example.com") })
    await expect(getBackstageApiSession()).resolves.toBeNull()
  })

  it("returns the session for an admin", async () => {
    withAuth.mockResolvedValue({ user: user(ADMIN) })
    await expect(getBackstageApiSession()).resolves.toEqual({
      email: ADMIN,
      workosUserId: user(ADMIN).id,
    })
  })
})

// What an admin sees on the subdomain when WORKOS_COOKIE_DOMAIN is unset: the
// main-origin cookie never reaches backstage.energycurve.app, the proxy sends
// them to energycurve.app/login, and there — where they *are* signed in — the
// login page bounces to /dashboard and the returnTo is dropped. No loop, but
// never the panel. The doc states this; this test is what makes it true.
describe("the subdomain without a shared cookie", () => {
  it("lands a signed-in admin on /dashboard, not back on the panel", () => {
    const onSubdomain = resolveAuthRoute({
      pathname: "/backstage",
      workosConfigured: true,
      hasUser: false,
    })
    expect(onSubdomain).toEqual({
      type: "redirect",
      target: "/login?returnTo=%2Fbackstage",
    })

    const onMainLogin = resolveAuthRoute({
      pathname: "/login",
      search: "?returnTo=%2Fbackstage",
      workosConfigured: true,
      hasUser: true,
    })
    expect(onMainLogin).toEqual({ type: "redirect", target: "/dashboard" })
  })
})

// The runbook names files, env vars and log events. If one of them moves, the
// doc is lying; this is what turns that into a red test instead of a surprise.
describe("docs/runbooks/backstage-acceso.md matches the code", () => {
  const root = join(__dirname, "..")
  const read = (path: string) => readFileSync(join(root, path), "utf8")
  const doc = read("docs/runbooks/backstage-acceso.md")

  it("names the host the code actually matches", () => {
    expect(read("lib/backstage/hosts.ts")).toContain(
      'BACKSTAGE_HOST = "backstage.energycurve.app"'
    )
    expect(read("next.config.ts")).toContain(
      'const BACKSTAGE_HOST = "backstage.energycurve.app"'
    )
    expect(doc).toContain("backstage.energycurve.app")
  })

  it("names the log events the guard and the allowlist emit", () => {
    expect(read("lib/backstage/guard.ts")).toContain('"backstage.non_admin_attempt"')
    expect(read("lib/backstage/config.ts")).toContain('"backstage.admin_allowlist_fallback"')
    expect(doc).toContain("backstage.non_admin_attempt")
    expect(doc).toContain("backstage.admin_allowlist_fallback")
  })

  it("describes the shared cookie the way the code scopes it", () => {
    // Google's PKCE cookie is written by AuthKit itself, so it has AuthKit's
    // scope: our code must not write a copy of it.
    expect(read("lib/auth/social-auth.ts")).toContain("await getSignInUrl(")
    expect(read("app/auth/social/google/route.ts")).not.toContain("cookies.set")
    // Commented out in the example: setting it locally drops the session.
    expect(read(".env.example")).toMatch(/^# WORKOS_COOKIE_DOMAIN=\.energycurve\.app$/m)
    expect(doc).toContain("WORKOS_COOKIE_DOMAIN")
    expect(doc).toContain(".energycurve.app")
  })

  it("points at this test as the one that pins the silent redirect", () => {
    expect(doc).toContain("tests/backstage-guard.test.ts")
  })
})
