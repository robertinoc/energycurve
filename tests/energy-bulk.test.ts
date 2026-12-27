import { describe, expect, it } from "vitest"

import { requiresConsent } from "@/lib/analytics/posthog-server"
import { parseEnergyInput, readEnergyEntries } from "@/lib/playlists/energy-bulk"

describe("reading a typed energy", () => {
  it.each([
    ["7", 7],
    ["7.55", 7.6],
    ["7,5", 7.5],
    [" 10 ", 10],
    ["", null],
    ["  ", null],
    ["0", undefined],
    ["11", undefined],
    ["7a", undefined],
    ["1e1", undefined],
    ["-3", undefined],
  ])("%j", (raw, value) => {
    expect(parseEnergyInput(raw)).toBe(value)
  })
})

describe("a batch of them", () => {
  const ids = ["a", "b", "c"]

  it("fills and empties together", () => {
    expect(
      readEnergyEntries(
        [
          { trackId: "a", value: "8" },
          { trackId: "b", value: "" },
        ],
        ids
      )
    ).toEqual({
      ok: true,
      changes: [
        { trackId: "a", energy: 8 },
        { trackId: "b", energy: null },
      ],
    })
  })

  it("gives no changes at all when one value is wrong, and says which", () => {
    expect(
      readEnergyEntries(
        [
          { trackId: "a", value: "8" },
          { trackId: "b", value: "80" },
        ],
        ids
      )
    ).toEqual({ ok: false, invalid: ["b"] })
  })

  it.each([
    [[{ trackId: "other-set", value: "5" }]],
    [[{ trackId: "a", value: 5 }]],
    [
      [
        { trackId: "a", value: "5" },
        { trackId: "a", value: "6" },
      ],
    ],
    [[null]],
    [[]],
    ["a"],
  ])("refuses %j", (entries) => {
    expect(readEnergyEntries(entries, ids).ok).toBe(false)
  })

  it("is only counted with consent", () => {
    expect(requiresConsent("energy_bulk_saved")).toBe(true)
  })
})
