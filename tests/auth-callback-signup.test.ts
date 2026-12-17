import { beforeEach, describe, expect, it, vi } from "vitest"

import { signupMethodFromWorkOS } from "@/lib/auth/signup-method"

/**
 * A new account made through the AuthKit callback (Google, in practice) emits
 * `signup`, like the password flows always did (17/12/2026).
 *
 * Before this, the callback emitted nothing: every Google signup was missing
 * from the activation funnel and from the backstage's "signups" count, which
 * reads that event. The route runs for real here, with `handleAuth` replaced by
 * a stub that hands back the options so the test can call `onSuccess` the way
 * AuthKit does. `captureServerEvent` is the real one, with PostHog's client
 * mocked, so the consent rule it applies is the one under test too.
 */

const posthog = vi.hoisted(() => ({
  captured: [] as Array<{ distinctId: string; event: string; properties?: Record<string, unknown> }>,
}))
const auth = vi.hoisted(() => ({
  onSuccess: undefined as undefined | ((data: Record<string, unknown>) => Promise<void>),
}))
const sync = vi.hoisted(() => ({
  created: true,
  calls: 0,
}))
const welcome = vi.hoisted(() => ({ scheduled: [] as string[] }))
const request = vi.hoisted(() => ({ cookie: undefined as string | undefined }))

vi.mock("posthog-node", () => ({
  PostHog: class {
    capture(message: { distinctId: string; event: string; properties?: Record<string, unknown> }) {
      posthog.captured.push(message)
    }
  },
}))

vi.mock("@workos-inc/authkit-nextjs", () => ({
  handleAuth: (options: { onSuccess: typeof auth.onSuccess }) => {
    auth.onSuccess = options.onSuccess
    return async () => new Response(null, { status: 307 })
  },
}))

vi.mock("@/services/profile-service", () => ({
  syncProfileFromWorkOSUserWithCreation: async (user: { id: string; email: string }) => {
    sync.calls += 1
    return {
      profile: { id: `profile_${user.id}`, email: user.email },
      created: sync.created,
    }
  },
}))

vi.mock("@/services/activation-email-service", () => ({
  scheduleWelcomeEmail: (profile: { id: string }) => {
    welcome.scheduled.push(profile.id)
  },
}))

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "ec_analytics_consent" && request.cookie !== undefined
        ? { name, value: request.cookie }
        : undefined,
  }),
  headers: async () => ({ get: () => null }),
}))

vi.mock("@/lib/observability/logger", () => ({
  logWarn: vi.fn(),
  logError: vi.fn(),
  logInfo: vi.fn(),
}))

process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test"

async function signIn(authenticationMethod: string | undefined) {
  await import("@/app/auth/callback/route")
  expect(auth.onSuccess, "the route registers an onSuccess with handleAuth").toBeTypeOf("function")

  await auth.onSuccess!({
    user: { id: "user_01", email: "dj@example.com", firstName: null, lastName: null },
    authenticationMethod,
  })
  // captureServerEvent is fire-and-forget: let its microtasks settle.
  await new Promise((resolve) => setTimeout(resolve, 0))
}

const signups = () => posthog.captured.filter((message) => message.event === "signup")

beforeEach(() => {
  posthog.captured.length = 0
  welcome.scheduled.length = 0
  sync.created = true
  sync.calls = 0
  request.cookie = undefined
})

describe("a new account through the callback", () => {
  it("emits signup with method google for a Google signup", async () => {
    await signIn("GoogleOAuth")

    expect(signups()).toEqual([
      {
        distinctId: "profile_user_01",
        event: "signup",
        properties: { method: "google", workosMethod: "GoogleOAuth" },
      },
    ])
  })

  it("reads the method from WorkOS: a password signup on the hosted page says password", async () => {
    await signIn("Password")

    expect(signups().map((message) => message.properties?.method)).toEqual(["password"])
  })

  it("is sent without asking for consent, like the password signup (decision of 10/11/2026)", async () => {
    request.cookie = "denied.v1"
    await signIn("GoogleOAuth")

    expect(signups()).toHaveLength(1)
  })

  it("still schedules the welcome, exactly as before", async () => {
    await signIn("GoogleOAuth")

    expect(welcome.scheduled).toEqual(["profile_user_01"])
  })
})

describe("a returning account through the callback", () => {
  it("emits no signup: logging in again is not signing up", async () => {
    sync.created = false
    await signIn("GoogleOAuth")

    expect(sync.calls).toBe(1)
    expect(signups()).toEqual([])
  })
})

describe("WorkOS's method, in the event's words", () => {
  it.each([
    ["GoogleOAuth", "google"],
    ["Password", "password"],
    ["MagicAuth", "other"],
    ["MicrosoftOAuth", "other"],
    [undefined, "unknown"],
    ["", "unknown"],
  ])("%j → %s", (workos, ours) => {
    expect(signupMethodFromWorkOS(workos)).toBe(ours)
  })
})
