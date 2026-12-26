import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { RevenuePanel } from "@/app/(en)/backstage/RevenuePanel"
import type { RevenueData } from "@/lib/backstage/revenue"
import type { BackstageUserRow } from "@/lib/backstage/users"

const stopped = {
  id: "u1",
  email: "stopped@example.com",
  name: null,
  plan: "free",
  paidAt: "2026-11-10T00:00:00Z",
} as BackstageUserRow

const data: RevenueData = {
  billing: [],
  endings: [],
  priceFacts: [],
  checkouts: [],
  orphanCheckouts: 2,
}

const render = (props: { data: RevenueData | null }) =>
  renderToStaticMarkup(
    createElement(RevenuePanel, { users: [stopped], wallEvents: null, ...props })
  )

describe("Revenue panel", () => {
  it("says what it doesn't know instead of filling it in", () => {
    const html = render({ data })

    expect(html).toContain("stopped@example.com")
    expect(html).toContain("no reason recorded")
    expect(html).toContain("no end recorded")
    expect(html).toContain("That is not zero")
    expect(html).toContain("2 completed checkouts belong to deleted accounts")
    expect(html).not.toContain("$")
  })

  it("shows nothing partial when billing can't be read", () => {
    const html = render({ data: null })

    expect(html).toContain("could not be read")
    expect(html).not.toContain("stopped@example.com")
  })
})
