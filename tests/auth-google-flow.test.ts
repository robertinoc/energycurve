import { exportJWK, generateKeyPair, SignJWT } from "jose"
import { NextRequest } from "next/server"
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

/**
 * Google end to end against the real AuthKit: our start route, whatever the
 * browser does in the middle, and the real callback. The cookie jar stands in
 * for the phone's.
 */

const ORIGIN = "http://localhost:3010"

const jar = vi.hoisted(() => {
  process.env.WORKOS_CLIENT_ID = "client_test"
  process.env.WORKOS_API_KEY = "sk_test_fake"
  process.env.WORKOS_COOKIE_PASSWORD = "test-cookie-password-of-at-least-32-characters"
  process.env.NEXT_PUBLIC_WORKOS_REDIRECT_URI = "http://localhost:3010/auth/callback"
  return new Map<string, string>()
})

function store(name: string, value: string) {
  if (value) jar.set(name, value)
  else jar.delete(name)
}

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "localhost:3010" }),
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) } : undefined),
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string) => store(name, value),
    delete: (name: string | { name: string }) =>
      jar.delete(typeof name === "string" ? name : name.name),
  }),
}))
vi.mock("@/services/profile-service", () => ({
  syncProfileFromWorkOSUserWithCreation: async () => ({ profile: { id: "p1" }, created: false }),
}))
vi.mock("@/services/activation-email-service", () => ({ scheduleWelcomeEmail: () => {} }))

/** What a browser keeps from a response. */
function keep(response: Response) {
  for (const header of response.headers.getSetCookie()) {
    const [pair] = header.split(";")
    const at = pair!.indexOf("=")
    store(pair!.slice(0, at), decodeURIComponent(pair!.slice(at + 1)))
  }
  return response
}

const cookieHeader = () => [...jar].map(([n, v]) => `${n}=${v}`).join("; ")

async function startGoogle(returnTo: string) {
  const { GET } = await import("@/app/auth/social/google/route")
  const response = keep(
    await GET(new Request(`${ORIGIN}/auth/social/google?returnTo=${encodeURIComponent(returnTo)}`))
  )

  return new URL(response.headers.get("location")!)
}

async function comeBackFromGoogle(authorization: URL) {
  const { GET } = await import("@/app/auth/callback/route")
  const state = authorization.searchParams.get("state")!

  return GET(
    new NextRequest(`${ORIGIN}/auth/callback?code=abc&state=${encodeURIComponent(state)}`, {
      headers: { cookie: cookieHeader() },
    })
  )
}

let jwks: object
let token: string

// One key for the file: AuthKit keeps the first key set it reads.
beforeAll(async () => {
  const { publicKey, privateKey } = await generateKeyPair("RS256")
  jwks = { keys: [{ ...(await exportJWK(publicKey)), kid: "k", alg: "RS256" }] }
  token = await new SignJWT({ sid: "s", auth_time: 1 })
    .setProtectedHeader({ alg: "RS256", kid: "k" })
    .setExpirationTime("1h")
    .sign(privateKey)
})

beforeEach(() => {
  jar.clear()
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) =>
    String(input instanceof Request ? input.url : input).includes("/jwks/")
      ? Response.json(jwks)
      : Response.json({
          access_token: token,
          refresh_token: "refresh",
          user: { object: "user", id: "user_1", email: "dj@example.com" },
        })
  )
})

describe("signing in with Google", () => {
  it("goes to Google, asking which account, with PKCE", async () => {
    const url = await startGoogle("/dashboard")

    expect(url.searchParams.get("provider")).toBe("GoogleOAuth")
    expect(url.searchParams.get("provider_query_params[prompt]")).toBe("select_account")
    expect(url.searchParams.get("code_challenge_method")).toBe("S256")
    expect(url.searchParams.get("code_challenge")).toBeTruthy()
  }, 30_000)

  it("comes back signed in, where it was going", async () => {
    const response = await comeBackFromGoogle(await startGoogle("/dashboard/library"))

    expect(response.headers.get("location")).toBe(`${ORIGIN}/dashboard/library`)
  })

  it("survives the login page being loaded again in the middle", async () => {
    const authorization = await startGoogle("/dashboard")
    const { default: proxy } = await import("@/proxy")

    // A reload or a preload of /login while Google's screen is up.
    keep(await proxy(new NextRequest(`${ORIGIN}/login`, { headers: { accept: "text/html" } })))

    const response = await comeBackFromGoogle(authorization)

    expect(response.headers.get("location")).toBe(`${ORIGIN}/dashboard`)
  })

  it("refuses a callback this browser never started", async () => {
    const authorization = await startGoogle("/dashboard")
    jar.clear()

    const response = await comeBackFromGoogle(authorization)

    expect(response.headers.get("location")).toContain("error=auth")
  })
})
