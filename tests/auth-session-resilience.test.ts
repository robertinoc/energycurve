import { generateKeyPair, exportJWK, SignJWT } from "jose"
import { sealData } from "iron-session"
import { NextRequest } from "next/server"
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest"

/**
 * The real proxy and the real AuthKit, with only the network faked. What a
 * phone goes through when the app is reopened after the access token expired.
 */

const PASSWORD = "test-cookie-password-of-at-least-32-characters"
const ORIGIN = "http://localhost:3010"

vi.hoisted(() => {
  process.env.WORKOS_CLIENT_ID = "client_test"
  process.env.WORKOS_API_KEY = "sk_test_fake"
  process.env.WORKOS_COOKIE_PASSWORD = "test-cookie-password-of-at-least-32-characters"
  process.env.NEXT_PUBLIC_WORKOS_REDIRECT_URI = "http://localhost:3010/auth/callback"
})

let jwks: object
let privateKey: CryptoKey

beforeAll(async () => {
  const pair = await generateKeyPair("RS256")
  privateKey = pair.privateKey
  jwks = { keys: [{ ...(await exportJWK(pair.publicKey)), kid: "k", alg: "RS256", use: "sig" }] }
})

afterEach(() => vi.unstubAllGlobals())

/** WorkOS answers the key set, and `onRefresh` whatever the case needs. */
function fakeWorkOS(onRefresh: () => Response | Promise<Response>) {
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) =>
    String(input instanceof Request ? input.url : input).includes("/jwks/")
      ? Response.json(jwks)
      : onRefresh()
  )
}

async function sessionCookie(expiresAt: string) {
  const accessToken = await new SignJWT({ sid: "session_test", auth_time: 1 })
    .setProtectedHeader({ alg: "RS256", kid: "k" })
    .setExpirationTime(expiresAt)
    .sign(privateKey)

  return sealData(
    { accessToken, refreshToken: "refresh_test", user: { id: "user_test" } },
    { password: PASSWORD, ttl: 0 }
  )
}

async function open(path: string, init: { cookie?: string; headers?: Record<string, string> } = {}) {
  const { default: proxy } = await import("@/proxy")

  return proxy(
    new NextRequest(`${ORIGIN}${path}`, {
      headers: {
        accept: "text/html",
        ...(init.cookie ? { cookie: `wos-session=${init.cookie}` } : {}),
        ...init.headers,
      },
    })
  )
}

const deletesSession = (response: Response) =>
  response.headers.getSetCookie().some((c) => /^wos-session=;/.test(c))

describe("reopening with an expired access token", () => {
  it.each([
    ["the network drops", () => Promise.reject(new TypeError("fetch failed"))],
    ["WorkOS answers 503", () => Response.json({ message: "down" }, { status: 503 })],
  ])("keeps the session when %s", async (_name, answer) => {
    fakeWorkOS(answer)

    const response = await open("/dashboard", { cookie: await sessionCookie("-1h") })

    expect(deletesSession(response)).toBe(false)
  }, 30_000)

  it("ends it when WorkOS says the session is over", async () => {
    fakeWorkOS(() => Response.json({ error: "invalid_grant" }, { status: 400 }))

    const response = await open("/dashboard", { cookie: await sessionCookie("-1h") })

    expect(deletesSession(response)).toBe(true)
  })
})

describe("a session from before the upgrade", () => {
  // The claims a WorkOS access token carries today (read from the dev tenant).
  // AuthKit 4 throws a session out if `auth_time` is missing.
  it("is kept as it is", async () => {
    fakeWorkOS(() => Response.json({}, { status: 500 }))

    const response = await open("/dashboard", { cookie: await sessionCookie("5m") })

    expect(response.status).toBe(200)
    expect(deletesSession(response)).toBe(false)
  })
})

describe("requests that never reach WorkOS", () => {
  const verifierCookies = (response: Response) =>
    response.headers.getSetCookie().filter((c) => c.startsWith("wos-auth-verifier"))

  it.each([
    ["a prefetch", { "next-router-prefetch": "1", rsc: "1" }],
    ["a client navigation", { rsc: "1", accept: "text/x-component" }],
  ])("write no sign-in cookie on %s", async (_name, headers) => {
    fakeWorkOS(() => Response.json({}))

    expect(verifierCookies(await open("/login", { headers }))).toEqual([])
  })
})

describe("what a failed renewal leaves behind", () => {
  async function failInTheApp(answer: () => Response) {
    fakeWorkOS(answer)
    const lines: string[] = []
    const spy = vi.spyOn(console, "warn").mockImplementation((line) => lines.push(String(line)))
    const { default: proxy } = await import("@/proxy")
    const cookie = await sessionCookie("-1h")
    const response = await proxy(
      new NextRequest(`${ORIGIN}/dashboard`, {
        headers: { accept: "text/html", cookie: `wos-session=${cookie}; ec_app=1` },
      })
    )
    spy.mockRestore()

    return { response, log: lines.join("\n"), cookie }
  }

  it("is logged with the reason and where, without the session", async () => {
    const { log, cookie } = await failInTheApp(() =>
      Response.json({ error: "invalid_grant" }, { status: 400 })
    )

    expect(log).toContain("auth.session_refresh_failed")
    expect(log).toContain('"reason":"invalid_grant"')
    expect(log).toContain('"app":"pwa"')
    expect(log).not.toContain("refresh_test")
    expect(log).not.toContain(cookie)
  })

  it("asks to try again when the session was kept", async () => {
    const { response } = await failInTheApp(() => Response.json({}, { status: 503 }))

    expect(response.headers.get("location")).toContain("error=session_retry")
  }, 30_000)
})
