import { describe, expect, it } from "vitest"

import { resolveAuthRoute } from "@/lib/auth/auth-routing"

const signedIn = (pathname: string, returnTo?: string) =>
  resolveAuthRoute({
    pathname,
    search: returnTo ? `?${new URLSearchParams({ returnTo })}` : "",
    workosConfigured: true,
    hasUser: true,
  })

describe("signed in, on a sign-in page", () => {
  it.each(["/login", "/signup"])("goes where %s was asked to return", (page) => {
    expect(signedIn(page, "/backstage")).toEqual({ type: "redirect", target: "/backstage" })
    expect(signedIn(page, "/dashboard/library?tab=1")).toMatchObject({
      target: "/dashboard/library?tab=1",
    })
  })

  it.each([undefined, "/login", "/signup", "/pricing", "/dashboards", "https://elsewhere.test"])(
    "goes to the dashboard with %s",
    (returnTo) => {
      expect(signedIn("/login", returnTo)).toMatchObject({ target: "/dashboard" })
    }
  )
})
