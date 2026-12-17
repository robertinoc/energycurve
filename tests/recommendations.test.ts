import { describe, expect, it } from "vitest"

import { formatTemplate, ISSUE_COPY } from "@/lib/content/analysis-copy"
import { analyzePlaylist } from "@/lib/engine/analysis"
import { resolveTrackEnergies } from "@/lib/engine/energy-score"
import {
  buildRecommendations,
  suggestReorder,
} from "@/lib/engine/recommendations"
import {
  EXAMPLE_SET_CONTEXT,
  EXAMPLE_SET_GENRE,
  EXAMPLE_SET_TRACKS,
} from "@/lib/product/example-set"
import type { ResolvedTrackEnergy } from "@/types/analysis"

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

describe("ISSUE_COPY", () => {
  it("has non-empty EN and ES strings for every issue type", () => {
    for (const [type, copy] of Object.entries(ISSUE_COPY)) {
      for (const locale of ["en", "es"] as const) {
        expect(copy.title[locale], `${type} title ${locale}`).toBeTruthy()
        expect(copy.body[locale], `${type} body ${locale}`).toBeTruthy()
        expect(
          copy.recommendation[locale],
          `${type} recommendation ${locale}`
        ).toBeTruthy()
      }
    }
  })
})

describe("formatTemplate", () => {
  it("interpolates named slots", () => {
    expect(formatTemplate("Track {from} to {to}: {delta}", {
      from: 2,
      to: 3,
      delta: 4,
    })).toBe("Track 2 to 3: 4")
  })

  it("leaves unknown slots visible", () => {
    expect(formatTemplate("Hello {missing}", {})).toBe("Hello {missing}")
  })
})

describe("buildRecommendations", () => {
  it("maps every detected issue to localized copy with interpolated values", () => {
    const analysis = analyzePlaylist({
      // 9 → 4.5 is a −4.5 cliff for house (drop tolerance 2).
      curve: [6.5, 7.5, 9, 4.5, 6, 7, 8, 9, 9.2, 8.9, 9.1, 9],
      genre: "house",
      context: "main",
    })

    const en = buildRecommendations(analysis, "en")
    const es = buildRecommendations(analysis, "es")

    expect(en).toHaveLength(analysis.issues.length)
    expect(es).toHaveLength(analysis.issues.length)

    const drop = en.find((r) => r.issue.type === "abrupt_drop")
    expect(drop?.body).toContain("4.5 points")
    expect(drop?.body).toContain("tracks 3 and 4")

    const dropEs = es.find((r) => r.issue.type === "abrupt_drop")
    expect(dropEs?.body).toContain("4.5 puntos")

    for (const recommendation of [...en, ...es]) {
      expect(recommendation.title).not.toMatch(/\{\w+\}/)
      expect(recommendation.body).not.toMatch(/\{\w+\}/)
      expect(recommendation.action).not.toMatch(/\{\w+\}/)
    }
  })

  it("localizes the positive breather copy too", () => {
    const analysis = analyzePlaylist({
      curve: [6, 7, 8, 8.5, 9, 6.5, 7.5, 8.5, 9, 9.2, 8.9, 9.2],
      genre: "house",
      context: "main",
    })

    const es = buildRecommendations(analysis, "es")
    const breather = es.find((r) => r.issue.type === "good_breather")

    expect(breather?.title).toBe("Respiro bien ubicado")
    expect(breather?.body).not.toMatch(/\{\w+\}/)
  })
})

describe("suggestReorder", () => {
  it("suggests the optimized order when it meaningfully improves the score", () => {
    const scores = [9, 3, 6, 4, 8, 5]
    const input = energies(scores)
    const original = analyzePlaylist({
      curve: scores,
      genre: "house",
      context: "opening",
    })

    const suggestion = suggestReorder(
      input,
      "house",
      "opening",
      original.setScore,
      "en"
    )

    expect(suggestion).not.toBeNull()
    expect(suggestion?.suggestedAnalysis.setScore).toBeGreaterThanOrEqual(
      original.setScore + 0.5
    )
    // The suggested order is a permutation of the original positions.
    expect([...(suggestion?.suggestedOrder ?? [])].sort((a, b) => a - b)).toEqual(
      [1, 2, 3, 4, 5, 6]
    )
    expect(suggestion?.rationale).toContain("opening")
  })

  it("returns null when the set already follows its ideal curve", () => {
    const scores = [3, 3.5, 4.2, 4.8, 5.5, 6]
    const input = energies(scores)
    const original = analyzePlaylist({
      curve: scores,
      genre: "house",
      context: "opening",
    })

    expect(
      suggestReorder(input, "house", "opening", original.setScore, "en")
    ).toBeNull()
  })

  it("localizes the rationale", () => {
    const scores = [9, 3, 6, 4, 8, 5]
    const suggestion = suggestReorder(
      energies(scores),
      "house",
      "opening",
      1,
      "es"
    )

    expect(suggestion?.rationale).toContain("curva ideal")
  })

  it("returns null for fewer than two tracks", () => {
    expect(suggestReorder(energies([7]), "house", "main", 5, "en")).toBeNull()
  })
})

/**
 * Two bugs the 16/12/2026 batch found on the example set (lib/product/example-set.ts),
 * pinned here on the same data so the preview can't regress.
 */
describe("the example set's advice says what the engine measured", () => {
  const setEnergies = resolveTrackEnergies(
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
  const durations = EXAMPLE_SET_TRACKS.map((track) => track.durationSeconds)
  const analysis = analyzePlaylist({
    curve: setEnergies.map((entry) => entry.score),
    genre: EXAMPLE_SET_GENRE,
    context: EXAMPLE_SET_CONTEXT,
    trackMeta: setEnergies.map((entry) => ({ source: entry.source, bpm: entry.bpm })),
    durationsSeconds: durations,
    slot: null,
  })

  it.each(["en", "es"] as const)(
    "never tells a track it is outside a range it sits inside (%s)",
    (locale) => {
      // It used to quote the whole ideal curve's min–max ("energy 8, outside
      // the 7–9.5 range"), while the issue fires on the distance from the
      // ideal at *that* track. The range quoted now is that track's own.
      const flagged = buildRecommendations(analysis, locale).filter(
        (rec) => rec.issue.type === "context_range"
      )
      expect(flagged.length).toBeGreaterThan(0)

      for (const rec of flagged) {
        const position = rec.issue.trackPositions[0]
        const score = analysis.curve[position - 1]
        const ideal = analysis.targetCurve[position - 1]
        const numbers = [...rec.body.matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0]))
        // position, score, ideal, low, high — in that order in both locales.
        const [low, high] = numbers.slice(-2)

        expect(low).toBeLessThanOrEqual(ideal)
        expect(high).toBeGreaterThanOrEqual(ideal)
        expect(score < low || score > high, `${rec.body}`).toBe(true)
        expect(rec.body).toContain(String(Math.round(ideal * 10) / 10))
      }
    }
  )

  it("reads the suggested order with the set's real lengths", () => {
    // 11 tracks, 51 minutes. Without the durations the suggested order was
    // re-timed at 3 minutes a track (33) and flagged set_too_short.
    expect(analysis.timing.totalMinutes).toBe(51)

    const withLengths = suggestReorder(
      setEnergies,
      EXAMPLE_SET_GENRE,
      EXAMPLE_SET_CONTEXT,
      analysis.setScore,
      "en",
      null,
      durations
    )
    const withoutLengths = suggestReorder(
      setEnergies,
      EXAMPLE_SET_GENRE,
      EXAMPLE_SET_CONTEXT,
      analysis.setScore,
      "en"
    )

    expect(withLengths).not.toBeNull()
    expect(withLengths!.suggestedAnalysis.timing.totalMinutes).toBe(51)
    expect(
      withLengths!.suggestedAnalysis.issues.map((issue) => issue.type)
    ).not.toContain("set_too_short")

    // Set length is an info issue with zero penalty: the lengths change what
    // the suggestion says about timing, never its order or its score.
    expect(withLengths!.suggestedOrder).toEqual(withoutLengths!.suggestedOrder)
    expect(withLengths!.suggestedAnalysis.setScore).toBe(
      withoutLengths!.suggestedAnalysis.setScore
    )
  })
})
