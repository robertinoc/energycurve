import { describe, expect, it } from "vitest"

import { EXAMPLE_SET, EXAMPLE_SET_NAME } from "@/lib/tools/example-set"

/**
 * The energy-curve tool's try-it set (TOOL.10).
 *
 * Unlike the dashboard set — a real set with real titles, which is fine — this
 * one is deliberately badly built and the page criticises it, so every name has
 * to be invented: a made-up track under a real artist's name reads as a record
 * that exists and doesn't, on a public page the DJs who know those people read.
 * See the comment at the top of lib/tools/example-set.ts.
 *
 * "Brannock" slipped through as a real artist (on Discogs and Beatport) and was
 * replaced on 08/12/2026. This guards the class of mistake, not that one name.
 */
describe("the energy-curve tool's example set", () => {
  it("is a set's worth of tracks with a name", () => {
    expect(EXAMPLE_SET.length).toBeGreaterThanOrEqual(8)
    expect(EXAMPLE_SET.length).toBeLessThanOrEqual(30)
    expect(EXAMPLE_SET_NAME.trim()).not.toBe("")
  })

  it("names no real artist that was caught leaking onto the public page", () => {
    // Lowercased exact-match list: real people whose names must never be
    // attached to these invented titles. Add to it when another is caught.
    const realArtistsCaught = ["brannock"]

    for (const track of EXAMPLE_SET) {
      expect(track.artist.trim(), "every row needs an artist").not.toBe("")
      expect(track.name.trim(), "every row needs a title").not.toBe("")
      expect(
        realArtistsCaught,
        `"${track.artist}" is a real artist on an invented set`
      ).not.toContain(track.artist.trim().toLowerCase())
    }
  })
})
