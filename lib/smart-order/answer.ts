/**
 * What was wrong with an answer the model gave, and whether it can be repaired
 * (decision of 17/12/2026, PR 2 point 7).
 *
 * Production, 08/12 to 17/12, thinking off: 3 of 13 orderings fell back with
 * `invalid_answer` (the last on 11/12), on sets of up to 56 tracks, in 8 s or
 * less. Nothing recorded which way the answer was wrong, so the first job here
 * is to say it: how many ids were missing, how many were not ours, how many
 * came twice, or that the answer did not parse at all. Counts only: no title,
 * artist, id or profile reaches the log or `smart_order_runs`.
 *
 * Pure functions, so every branch is testable without a model.
 */

export type AnswerProblem = "unparsed" | "mismatch"

export interface AnswerDiagnosis {
  problem: AnswerProblem
  /** Tracks of the set the answer left out. Null when it did not parse. */
  missing: number | null
  /** Entries that name no track of the set (or are not strings). */
  unknown: number | null
  /** Extra copies of a track already placed. */
  duplicated: number | null
}

/** The diagnosis for an answer we could not read as an order at all. */
export const UNPARSED: AnswerDiagnosis = {
  problem: "unparsed",
  missing: null,
  unknown: null,
  duplicated: null,
}

/**
 * Compares the answer (already mapped from aliases to ids: an alias we don't
 * know arrives as `undefined`) with the set. Null when it is an exact
 * permutation, which is the only answer used as is.
 */
export function diagnoseOrder(
  order: unknown,
  ids: readonly string[]
): AnswerDiagnosis | null {
  if (!Array.isArray(order)) {
    return UNPARSED
  }

  const known = new Set(ids)
  const seen = new Set<string>()
  let unknown = 0
  let duplicated = 0

  for (const entry of order) {
    if (typeof entry !== "string" || !known.has(entry)) {
      unknown += 1
    } else if (seen.has(entry)) {
      duplicated += 1
    } else {
      seen.add(entry)
    }
  }

  const missing = ids.length - seen.size

  if (missing === 0 && unknown === 0 && duplicated === 0) {
    return null
  }

  return { problem: "mismatch", missing, unknown, duplicated }
}

/**
 * The most a repair may touch, per kind: 2 tracks, or 5 % of the set rounded
 * up, whichever is larger. 2 at 20 tracks, 3 at 56, 4 at 80.
 *
 * Why this line. A missing track is the one thing a repair has to decide on
 * its own, so the cap is on those: past it, a meaningful share of the order
 * would be ours and not the AI's, and saying "Reordered with AI" about it
 * would stop being true. At 5 %, at least 19 of every 20 tracks keep the place
 * the AI gave them. Two as a floor, because on a short set 5 % rounds to one,
 * and a single dropped track is exactly the small, deterministic slip this
 * exists for. Duplicates and unknown entries move nothing (the first copy
 * stays, the rest are dropped), but many of them mean the answer was not an
 * order of this set, so they share the same cap. The 3 failures seen in
 * production did not record which kind they were, so this is a reasoned line,
 * not a measured one: the new columns are what will say whether it fits.
 */
export function repairLimit(total: number): number {
  return Math.max(2, Math.ceil(total * 0.05))
}

export function isRepairable(
  diagnosis: AnswerDiagnosis,
  total: number
): boolean {
  if (diagnosis.problem !== "mismatch") {
    return false
  }

  const limit = repairLimit(total)

  return (
    (diagnosis.missing ?? Infinity) <= limit &&
    (diagnosis.unknown ?? 0) + (diagnosis.duplicated ?? 0) <= limit
  )
}

/**
 * The repaired order: the AI's order with unknown entries and repeated copies
 * removed (the first copy keeps its place), and each missing track inserted
 * where the target curve is closest to its energy. Missing tracks go in, one
 * by one, in the set's own order; a tie goes to the earliest slot. Everything
 * the AI placed keeps its relative order.
 *
 * Deterministic on purpose: the same answer always repairs the same way, so a
 * repaired order can be explained and reproduced.
 */
export function repairOrder(
  order: readonly unknown[],
  tracks: readonly { id: string; energy: number }[],
  targetCurve: readonly number[]
): string[] {
  const known = new Set(tracks.map((track) => track.id))
  const kept: string[] = []
  const placed = new Set<string>()

  for (const entry of order) {
    if (typeof entry === "string" && known.has(entry) && !placed.has(entry)) {
      kept.push(entry)
      placed.add(entry)
    }
  }

  for (const track of tracks) {
    if (placed.has(track.id)) {
      continue
    }

    let best = kept.length
    let bestDistance = Infinity

    for (let slot = 0; slot <= kept.length; slot += 1) {
      const target = targetCurve[Math.min(slot, targetCurve.length - 1)]
      const distance =
        target === undefined ? 0 : Math.abs(track.energy - target)

      if (distance < bestDistance) {
        best = slot
        bestDistance = distance
      }
    }

    kept.splice(best, 0, track.id)
    placed.add(track.id)
  }

  return kept
}
