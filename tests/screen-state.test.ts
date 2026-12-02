import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { ScoreHeader } from "@/components/analysis/score-header"
import { analyzePlaylist } from "@/lib/engine/analysis"
import { resolveTrackEnergies } from "@/lib/engine/energy-score"
import {
  applyOperations,
  deriveFixes,
  deriveOrder,
  fixesForOrder,
  scoreOrder,
  type SetFix,
} from "@/lib/engine/fixes"
import { deriveScreenState, type ScreenStateInput } from "@/lib/engine/screen-state"
import { ANALYSIS_UI } from "@/lib/content/analysis-copy"

/**
 * After an AI ordering, everything on the analysis screen has to describe the
 * order on it. On 02/12/2026 it didn't: with the MINITEL set (43 tracks) the
 * screen said "you can reach 7.2" — the saved score plus the points of fixes
 * derived for the saved order — offered to "apply all 10" of those fixes on
 * top of the AI's order, and counted "0 of 3 decided" right next to it.
 */

const GENRE = "techno" as const
const CONTEXT = "main" as const
// A set with obvious problems: a dip, a spike, a flat stretch.
const RAW = [4, 9, 3, 5, 5, 5, 5, 8, 2, 7, 6, 9, 4, 8]

const rows = RAW.map((energy, index) => ({
  id: `t${index + 1}`,
  position: index + 1,
  bpm: 130,
  energy_score: energy,
}))
const originalIds = rows.map((row) => row.id)
const energies = resolveTrackEnergies(rows, CONTEXT, GENRE)

function saved(options: ScreenStateInput["options"] = {}) {
  const analysis = analyzePlaylist({
    curve: energies.map((entry) => entry.score),
    genre: GENRE,
    context: CONTEXT,
    trackMeta: energies.map((entry) => ({ source: entry.source, bpm: entry.bpm })),
    targetShape: options.targetShape ?? null,
  })
  const fixes = deriveFixes({
    trackIds: originalIds,
    energies,
    issues: analysis.issues,
    targetCurve: analysis.targetCurve,
    genre: GENRE,
    context: CONTEXT,
    baseScore: analysis.setScore,
    scoring: { targetShape: options.targetShape ?? null },
  })
  return { analysis, fixes }
}

function state(overrides: Partial<ScreenStateInput> = {}) {
  const { analysis, fixes } = saved(overrides.options)
  return deriveScreenState({
    originalIds,
    energies,
    genre: GENRE,
    context: CONTEXT,
    savedFixes: fixes,
    savedScore: analysis.setScore,
    smartOrder: null,
    applied: new Set(),
    discarded: new Set(),
    manualOps: [],
    ...overrides,
  })
}

const score = (ids: string[]) => scoreOrder(ids, originalIds, energies, GENRE, CONTEXT)

/** Every track a fix names sits where the fix says, in `order`. */
function describes(order: string[], fix: SetFix) {
  return fix.tracks.every((track) => order[track.position - 1] === track.id)
}

// An "AI order": the set rotated, so every position changes.
const AI_ORDER = [...originalIds.slice(5), ...originalIds.slice(0, 5)]

describe("after an AI ordering", () => {
  it("shows the AI order's own fixes, never the saved order's", () => {
    const { fixes: savedFixes } = saved()
    // The precondition that makes the test mean something: the saved fixes
    // do NOT describe the AI order.
    expect(savedFixes.some((fix) => fix.tracks.length > 0 && !describes(AI_ORDER, fix))).toBe(true)

    const screen = state({ smartOrder: AI_ORDER })

    expect(screen.baseIds).toEqual(AI_ORDER)
    expect(screen.fixes).toEqual(
      fixesForOrder(AI_ORDER, originalIds, energies, GENRE, CONTEXT).fixes
    )
    for (const fix of screen.fixes) {
      expect(describes(AI_ORDER, fix), fix.id).toBe(true)
    }
    expect(screen.referenceScore).toBe(score(AI_ORDER))
    expect(screen.currentScore).toBe(score(AI_ORDER))
  })

  it("offers only fixes that raise the real score, with their real points", () => {
    const screen = state({ smartOrder: AI_ORDER })

    for (const fix of screen.improving) {
      const withFix = deriveOrder(AI_ORDER, screen.fixes, new Set([fix.id]))
      expect(score(withFix)).toBeGreaterThan(screen.currentScore)
      expect(fix.points).toBeCloseTo(score(withFix) - screen.currentScore, 1)
    }
  })

  it("puts a real, reachable score behind 'you can reach'", () => {
    const screen = state({ smartOrder: AI_ORDER })

    if (screen.reachable !== null) {
      const all = deriveOrder(
        AI_ORDER,
        screen.fixes,
        new Set(screen.improving.map((fix) => fix.id))
      )
      expect(screen.reachable).toBeCloseTo(score(all), 1)
      expect(screen.reachable).toBeGreaterThan(screen.currentScore)
    } else {
      expect(screen.improving).toEqual([])
    }
  })

  it("has one count of fixes left, and observations carry no move", () => {
    const screen = state({ smartOrder: AI_ORDER })

    expect(screen.remainingCount).toBe(screen.improving.length)
    const actionable = screen.navigable.filter((fix) => fix.operations.length > 0)
    expect(actionable.map((fix) => fix.id).sort()).toEqual(
      screen.improving.map((fix) => fix.id).sort()
    )
  })
})

describe("when nothing left raises the score", () => {
  // Apply every improving fix until none is left: that order is "settled".
  function settledOrder() {
    let order = originalIds
    for (let round = 0; round < 20; round += 1) {
      const screen = state({ smartOrder: order })
      if (screen.improving.length === 0) return order
      order = deriveOrder(order, screen.fixes, new Set(screen.improving.map((f) => f.id)))
    }
    throw new Error("did not settle")
  }

  it("says so: no destination, nothing to apply", () => {
    // Not vacuous: the saved order does have fixes that raise the score.
    expect(state().improving.length).toBeGreaterThan(0)

    const screen = state({ smartOrder: settledOrder() })

    expect(screen.reachable).toBeNull()
    expect(screen.remainingCount).toBe(0)
    expect(screen.navigable.every((fix) => fix.operations.length === 0)).toBe(true)
  })

  it("renders the recommended-order state, without an arrow or Apply all", () => {
    const markup = renderToStaticMarkup(
      createElement(ScoreHeader, {
        currentScore: 7.6,
        potentialScore: null,
        gainedPoints: 0,
        totalPoints: 0,
        remainingCount: 0,
        decidableCount: 0,
        decidedCount: 0,
        smartOrdered: true,
        onApplyAll: () => {},
        pendingCount: 0,
        locale: "es",
      })
    )

    expect(markup).toContain(ANALYSIS_UI.settledTitle.es)
    expect(markup).toContain(ANALYSIS_UI.settledAiNote.es)
    expect(markup).not.toContain(ANALYSIS_UI.canReach.es)
    expect(markup).not.toContain("Aplicar los")
    expect(markup).not.toContain("decididos")
  })
})

describe("the live score", () => {
  it("moves with hand moves, not only with fixes", () => {
    const op = { trackId: originalIds[1], toIndex: 9 }
    const screen = state({ manualOps: [op] })

    expect(screen.currentScore).toBe(score(applyOperations(originalIds, [op])))
  })

  it("scores against the declared shape, like the server", () => {
    const options = { targetShape: "warm_up" as const }
    const { analysis } = saved(options)
    const screen = state({ options, manualOps: [{ trackId: originalIds[0], toIndex: 0 }] })

    // Not vacuous: the shape does change this set's score.
    expect(score(originalIds)).not.toBe(analysis.setScore)
    // An identity move: same order as saved, re-scored on the client.
    expect(screen.currentScore).toBe(analysis.setScore)
    expect(
      scoreOrder(originalIds, originalIds, energies, GENRE, CONTEXT, options)
    ).toBe(analysis.setScore)
  })
})
