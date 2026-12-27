import { describe, expect, it } from "vitest"

import { getSafeReturnTo } from "@/lib/auth/return-to"

describe("a return address", () => {
  it.each(["/dashboard", "/dashboard/playlists/1?tab=2#energy"])("keeps %s", (path) => {
    expect(getSafeReturnTo(path)).toBe(path)
  })

  it.each(["https://elsewhere.test", "//elsewhere.test", "/\\elsewhere.test", "/\t/elsewhere.test"])(
    "never leaves the app (%j)",
    (value) => {
      expect(getSafeReturnTo(value)).toBe("/dashboard")
    }
  )
})
