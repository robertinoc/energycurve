import { readFileSync } from "node:fs"
import path from "node:path"

import { describe, expect, it } from "vitest"

import { kpiCards } from "@/app/(en)/backstage/KpiCards"
import { internalReason, summarizeInternal } from "@/lib/backstage/internal-accounts"
import { percentOf } from "@/lib/backstage/rates"
import { computeUserKpis } from "@/lib/backstage/users"

/** docs/backstage-contract.md, the parts the code can be held to. */

const read = (file: string) => readFileSync(path.join(process.cwd(), file), "utf8")
const CONTRACT = read("docs/backstage-contract.md")

describe("the eight cards", () => {
  it("are the contract's, in its order", () => {
    const labels = kpiCards(computeUserKpis([]), 0).map((card) => card.label.replace(" · ", " ").replace(" days", " days"))

    expect(labels).toEqual([
      "Total users",
      "Active 30 days",
      "Used and left",
      "Never used",
      "Reached value",
      "New 30 days",
      "Paying",
      "Gifted",
    ])
    expect(CONTRACT).toContain(labels.join(", "))
  })

  it("show no rate under 20 cases", () => {
    expect(percentOf(3, 19)).toBeNull()
    expect(percentOf(5, 20)).toBe("25%")
  })
})

describe("the side menu", () => {
  it("lists the contract's sections in order, then Product, and no empty Feedback", () => {
    const nav = read("app/(en)/backstage/BackstageNav.tsx")
    const labels = [...nav.matchAll(/label: "([^"]+)"/g)].map((match) => match[1])

    expect(labels).toEqual([
      "Users",
      "Revenue",
      "Origin",
      "Audience",
      "Operations",
      "Opportunities",
      "Analytics",
      "Year",
      "AI usage",
      "Audio spike",
    ])
  })
})

describe("internal accounts", () => {
  const lists = { adminEmails: ["boss@gmail.com"], extra: " Friend@gmail.com " }

  it.each([
    ["boss@gmail.com", "admin"],
    ["Boss+e2e@gmail.com", "admin_alias"],
    ["e2e-pro@energycurve.app", "own_domain"],
    ["throwaway@example.com", "reserved_domain"],
    ["friend@gmail.com", "listed"],
    ["dj@gmail.com", null],
    ["someone+mix@gmail.com", null],
    ["dj@examplemusic.com", null],
  ])("%s → %s", (email, reason) => {
    expect(internalReason(email, lists)).toBe(reason)
  })

  it("counts each account once", () => {
    expect(summarizeInternal(["boss@gmail.com", "dj@gmail.com", "a@example.com"], lists)).toEqual({
      total: 2,
      byReason: [
        { reason: "admin", count: 1 },
        { reason: "reserved_domain", count: 1 },
      ],
    })
  })

  it("does not change the totals yet", () => {
    expect(read("lib/backstage/users.ts")).not.toContain("internal-accounts")
  })
})
