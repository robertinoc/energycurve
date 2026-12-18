import { describe, expect, it } from "vitest"

import { analyzePlaylist } from "@/lib/engine/analysis"
import { resolveTrackEnergies } from "@/lib/engine/energy-score"
import { suggestReorder } from "@/lib/engine/recommendations"
import { optimizeOrder, type TargetAnchors } from "@/lib/engine/reorder"
import {
  EXAMPLE_SET_CONTEXT,
  EXAMPLE_SET_GENRE,
  EXAMPLE_SET_TRACKS,
} from "@/lib/product/example-set"
import { CURVE_SHAPES, type CurveShape } from "@/lib/product/strategy"
import type { ResolvedTrackEnergy } from "@/types/analysis"

/**
 * B22 (decision of 18/12/2026, #353 B): the suggested order aims at, and is
 * scored against, the curve the set itself was scored against. A declared
 * shape used to reach the optimizer but not the suggested order's analysis; a
 * saved template reached neither.
 */

function energies(scores: number[]): ResolvedTrackEnergy[] {
  return scores.map((score, index) => ({
    trackId: `t${index + 1}`,
    position: index + 1,
    score,
    source: "manual" as const,
    bpm: null,
    camelot: null,
  }))
}

const exampleEnergies = resolveTrackEnergies(
  EXAMPLE_SET_TRACKS.map((track, index) => ({
    position: index + 1,
    bpm: track.bpm,
    energy_score: track.energy,
    genre: null,
    musical_key: track.key,
    perceived_db: null,
  })),
  EXAMPLE_SET_CONTEXT,
  EXAMPLE_SET_GENRE
)

function scoreOf(
  input: ResolvedTrackEnergy[],
  shape: CurveShape | null,
  anchors: TargetAnchors | null = null
) {
  return analyzePlaylist({
    curve: input.map((entry) => entry.score),
    genre: EXAMPLE_SET_GENRE,
    context: EXAMPLE_SET_CONTEXT,
    trackMeta: input.map((entry) => ({ source: entry.source, bpm: entry.bpm })),
    targetShape: shape,
    targetAnchors: anchors,
  }).setScore
}

describe("a declared shape", () => {
  it.each(CURVE_SHAPES)("scores the suggestion against %s, the shape it was built for", (shape) => {
    const original = scoreOf(exampleEnergies, shape)
    const suggestion = suggestReorder(
      exampleEnergies,
      EXAMPLE_SET_GENRE,
      EXAMPLE_SET_CONTEXT,
      original,
      "en",
      shape
    )

    if (!suggestion) return

    const ordered = suggestion.suggestedOrder.map((position) => exampleEnergies[position - 1])

    expect(suggestion.suggestedAnalysis.targetShape).toBe(shape)
    expect(suggestion.suggestedAnalysis.setScore).toBe(scoreOf(ordered, shape))
  })
})

describe("a saved template", () => {
  // A set that rises all the way, and a template that wants it to fall: the
  // derived target and the template disagree, so the two can't be confused.
  const rising = energies([2, 3, 4, 5, 6, 7, 8, 9])
  const falling: TargetAnchors = [
    [0, 9],
    [1, 2],
  ]

  it("reaches the optimizer: the suggested order is the one optimized for it", () => {
    const original = scoreOf(rising, null, falling)
    const suggestion = suggestReorder(
      rising,
      EXAMPLE_SET_GENRE,
      EXAMPLE_SET_CONTEXT,
      original,
      "en",
      null,
      null,
      falling
    )
    const optimized = optimizeOrder(rising, EXAMPLE_SET_GENRE, EXAMPLE_SET_CONTEXT, null, falling)

    expect(suggestion).not.toBeNull()
    expect(suggestion?.suggestedOrder).toEqual(optimized.order.map((index) => rising[index].position))
    // Falling, as the template asks.
    const curve = suggestion?.suggestedAnalysis.curve ?? []
    expect(curve[0]).toBeGreaterThan(curve[curve.length - 1])
  })

  it("scores the suggestion against the template, like the set's own score", () => {
    const original = scoreOf(rising, null, falling)
    const suggestion = suggestReorder(
      rising,
      EXAMPLE_SET_GENRE,
      EXAMPLE_SET_CONTEXT,
      original,
      "en",
      null,
      null,
      falling
    )
    const ordered = (suggestion?.suggestedOrder ?? []).map((position) => rising[position - 1])

    expect(suggestion?.suggestedAnalysis.setScore).toBe(scoreOf(ordered, null, falling))
    expect(suggestion?.suggestedAnalysis.setScore).toBeGreaterThan(original)
  })

  it("leaves a set with no shape and no template exactly as before", () => {
    const original = scoreOf(exampleEnergies, null)
    const before = suggestReorder(
      exampleEnergies,
      EXAMPLE_SET_GENRE,
      EXAMPLE_SET_CONTEXT,
      original,
      "en"
    )
    const after = suggestReorder(
      exampleEnergies,
      EXAMPLE_SET_GENRE,
      EXAMPLE_SET_CONTEXT,
      original,
      "en",
      null,
      null,
      null
    )

    expect(after).toEqual(before)
  })
})
