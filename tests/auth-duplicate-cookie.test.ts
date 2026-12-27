import { NextRequest } from "next/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

/**
 * An iPhone that signed in before the cookie became shared holds two session
 * cookies, and the server reads the old one.
 */

const authkit = vi.hoisted(() => vi.fn())

vi.mock("@workos-inc/authkit-nextjs", () => ({
  authkit,
  handleAuthkitHeaders: () => new Response("app"),
}))
vi.mock("@/lib/config/infrastructure-status", () => ({ isWorkOSConfigured: () => true }))

const { default: proxy } = await import("@/proxy")

beforeEach(() => {
  vi.stubEnv("WORKOS_COOKIE_DOMAIN", ".energycurve.app")
  authkit.mockReset().mockResolvedValue({ session: { user: { id: "u" } }, headers: new Headers() })
})

const open = (cookie: string, method = "GET") =>
  proxy(
    new NextRequest("https://energycurve.app/dashboard/library?tab=1", {
      method,
      headers: { cookie, accept: "text/html" },
    })
  )

describe("two session cookies", () => {
  it("expires only the host one and asks again, before anything reads them", async () => {
    const response = await open("wos-session=current; wos-session=stale")
    const [expired] = response.headers.getSetCookie()

    expect(response.headers.get("location")).toBe(
      "https://energycurve.app/dashboard/library?tab=1"
    )
    expect(expired).toMatch(/^wos-session=; Max-Age=0; Path=\/; HttpOnly; SameSite=Lax; Secure$/)
    // With a Domain it would sign the healthy session out.
    expect(expired).not.toContain("Domain")
    expect(authkit).not.toHaveBeenCalled()
  })

  it.each([
    ["one session", "wos-session=current"],
    ["it was tried a moment ago", "wos-session=a; wos-session=b; ec_session_tidy=1"],
  ])("leaves the request alone with %s", async (_name, cookie) => {
    await open(cookie)

    expect(authkit).toHaveBeenCalled()
  })

  it("never redirects a form post", async () => {
    await open("wos-session=a; wos-session=b", "POST")

    expect(authkit).toHaveBeenCalled()
  })

  it("does nothing where the cookie is not shared", async () => {
    vi.stubEnv("WORKOS_COOKIE_DOMAIN", "")
    await open("wos-session=a; wos-session=b")

    expect(authkit).toHaveBeenCalled()
  })
})

describe("a session AuthKit declares over", () => {
  it.each([
    [false, true],
    [true, false],
  ])("transient=%s expires a dead host cookie: %s", async (isTransient, expired) => {
    authkit.mockImplementation(async (_request, options) => {
      options.onSessionRefreshError({ error: new Error("x"), isTransient })
      return { session: { user: null }, headers: new Headers() }
    })

    const response = await open("wos-session=dead")

    expect(response.headers.getSetCookie().some((c) => /^wos-session=;(?!.*Domain)/.test(c))).toBe(
      expired
    )
  })
})
