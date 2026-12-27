import { readFileSync } from "node:fs"

import { describe, expect, it, vi } from "vitest"

/** The worker keeps out of the way of signing in. */
function handles(path: string, { method = "GET", mode = "navigate" } = {}) {
  const listeners: Record<string, (event: unknown) => void> = {}
  const self = {
    location: { origin: "https://energycurve.app" },
    addEventListener: (type: string, listener: (event: unknown) => void) => {
      listeners[type] = listener
    },
  }
  const respondWith = vi.fn((answer: Promise<unknown>) => answer.catch(() => {}))

  new Function("self", "caches", "fetch", readFileSync("public/sw.js", "utf8"))(
    self,
    { open: async () => ({ match: async () => undefined, put: async () => {} }) },
    async () => ({ ok: false })
  )
  listeners.fetch!({
    request: { url: `https://energycurve.app${path}`, method, mode },
    respondWith,
  })

  return respondWith.mock.calls.length > 0
}

describe("the service worker", () => {
  it.each(["/login", "/signup", "/auth/callback?code=x", "/auth/social/google", "/dashboard"])(
    "leaves %s to the network",
    (path) => {
      expect(handles(path)).toBe(false)
    }
  )

  it("never touches a form post", () => {
    expect(handles("/dashboard/playlists/1/gig", { method: "POST" })).toBe(false)
  })

  it("still keeps Gig Mode", () => {
    expect(handles("/dashboard/playlists/1/gig")).toBe(true)
  })
})
