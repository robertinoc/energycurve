import {
  applyOperations,
  deriveOrder,
  fixesForOrder,
  measurePendingFixes,
  partitionFixes,
  scoreOrder,
  type AnalysisOptions,
  type FixOperation,
  type SetFix,
} from "@/lib/engine/fixes"
import type {
  PlaylistContext,
  SupportedGenre,
} from "@/lib/product/strategy"
import type { PlaylistAnalysis, ResolvedTrackEnergy } from "@/types/analysis"

/**
 * Everything the analysis screen shows about the order on it, derived in one
 * place so it can't drift apart.
 *
 * The bug this replaces (02/12/2026, MINITEL set, 43 tracks): after an AI
 * ordering the screen kept the fixes the server derived for the SAVED order.
 * "You can reach 7.2" was the saved score plus their points; "Apply all 10"
 * ran their moves — computed for the saved order — on top of the AI's; the
 * curve's markers and the panel described problems of an order no longer on
 * screen; and two counters disagreed (10 to apply, "0 of 3 decided").
 *
 * Now the fixes are those of the base order on screen (the saved one, or the
 * AI's, derived by the same engine with the same inputs), and every number —
 * points, destination, counts — is the real score of a real order.
 */

export interface ScreenStateInput {
  originalIds: string[]
  /** Index-aligned to `originalIds`. */
  energies: ResolvedTrackEnergy[]
  genre: SupportedGenre
  context: PlaylistContext
  options?: AnalysisOptions
  /** Fixes the server derived for the saved order. */
  savedFixes: SetFix[]
  /** Score the server computed for the saved order. */
  savedScore: number
  /** The AI's order, when it replaced the saved one. */
  smartOrder: string[] | null
  applied: ReadonlySet<string>
  discarded: ReadonlySet<string>
  manualOps: readonly FixOperation[]
}

export interface ScreenState {
  /** The order fixes are derived from: the saved one, or the AI's. */
  baseIds: string[]
  /** Fixes of `baseIds`. */
  fixes: SetFix[]
  /** The base order's own analysis, when it isn't the saved one. */
  liveAnalysis: PlaylistAnalysis | null
  /** The order on screen: base + applied fixes + hand moves. */
  order: string[]
  currentScore: number
  /** What `baseIds` scores before any fix or hand move. */
  referenceScore: number
  /** Pending issues for the panel: improving fixes first-class, the rest as
   * observations (no operations, no points). Curve order. */
  navigable: SetFix[]
  /** Pending fixes that raise the real score now, with real points. */
  improving: SetFix[]
  decided: SetFix[]
  /** Real score of applying every improving fix; null when none raises it. */
  reachable: number | null
  /** The ONE count of fixes left, used everywhere on screen. */
  remainingCount: number
  decidedCount: number
}

export function deriveScreenState(input: ScreenStateInput): ScreenState {
  const scoring = {
    targetShape: input.options?.targetShape ?? null,
    targetAnchors: input.options?.targetAnchors ?? null,
  }
  const score = (ids: string[]) =>
    scoreOrder(ids, input.originalIds, input.energies, input.genre, input.context, scoring)

  const live = input.smartOrder
    ? fixesForOrder(
        input.smartOrder,
        input.originalIds,
        input.energies,
        input.genre,
        input.context,
        input.options
      )
    : null

  const baseIds = input.smartOrder ?? input.originalIds
  const fixes = live ? live.fixes : input.savedFixes

  const order = applyOperations(
    deriveOrder(baseIds, fixes, input.applied),
    input.manualOps
  )

  // Hand moves count too: the score used to stay at the saved one while the
  // DJ dragged tracks around, because only fixes and AI orders re-scored.
  const untouched =
    input.applied.size === 0 && input.manualOps.length === 0 && !input.smartOrder
  const currentScore = untouched ? input.savedScore : score(order)
  const referenceScore = live ? live.analysis.setScore : input.savedScore

  const { pending, decided } = partitionFixes(fixes, input.applied, input.discarded)
  const measured = measurePendingFixes({
    baseIds,
    fixes,
    applied: input.applied,
    pending,
    manualOps: input.manualOps,
    currentScore,
    score,
  })
  const improvingById = new Map(measured.improving.map((fix) => [fix.id, fix]))

  return {
    baseIds,
    fixes,
    liveAnalysis: live?.analysis ?? null,
    order,
    currentScore,
    referenceScore,
    navigable: pending.map(
      (fix) => improvingById.get(fix.id) ?? { ...fix, operations: [], points: 0 }
    ),
    improving: measured.improving,
    decided,
    reachable: measured.reachable,
    remainingCount: measured.improving.length,
    decidedCount: decided.filter((fix) => fix.operations.length > 0).length,
  }
}
