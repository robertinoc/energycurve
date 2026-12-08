/**
 * Choosing the major margin (DEFAULT_KEY_VARIANT.majorMargin) without fooling
 * ourselves.
 *
 * The detector calls minor tracks major, and a margin against major fixes that
 * — on a library that is mostly minor. Robertino's is techno and hard techno,
 * about 80 % minor by Traktor's reckoning, so a margin tuned on it can win just
 * by betting on minor. Three guards, all here so the script and the tests run
 * the same lines:
 *
 * 1. **A held-out half.** The margin is chosen on one half of the tracks and
 *    measured on the other, split by a hash of the file name so the split is
 *    the same on every run and owes nothing to the results.
 * 2. **The trivial line.** "Take the detected tonic and always say minor" is
 *    reported next to the margin. A margin that lands on it learned nothing a
 *    base rate doesn't know.
 * 3. **The majors.** How many of the tracks Traktor calls major still come out
 *    right, before and after, because that is what a minor bet spends.
 *
 * Pure: rows in, numbers out. scripts/key-mode-margin.mjs does the reading.
 */

import { parseCamelot, toCamelot } from "@/lib/music/camelot"

import type { ChromaMethod } from "./analysis-types"
import { classifyKeyRelation, KEY_RELATIONS, type KeyRelation } from "./key-accuracy"
import { detectKeyByVote, keyCandidates, type KeyProfileSet } from "./key-detection"

/** One row of `scripts/key-accuracy.mjs --json … --chroma`. */
export interface ChromaRow {
  file: string
  traktorKey: string | null
  error: string | null
  keyByVariant: Record<string, string | null>
  chromaByMethod?: Partial<
    Record<ChromaMethod, { chroma: number[]; segments: number[][] }>
  >
}

/**
 * The 715 of docs/key-accuracy-2026-12-07.md: analysed, with a readable
 * Traktor key, and a track for mixing — not one of Traktor's Factory Sounds
 * (loops it installs) nor an acapella.
 */
export function isMusicTrack(row: ChromaRow): boolean {
  return (
    row.error === null &&
    parseCamelot(toCamelot(row.traktorKey)) !== null &&
    !row.file.includes("Factory Sounds") &&
    !row.file.includes("/Acapellas/")
  )
}

/** The folder under MUSICA/ a track lives in, or its parent folder elsewhere. */
export function folderOf(file: string): string {
  const parts = file.split("/")
  const root = parts.indexOf("MUSICA")
  if (root !== -1 && root + 2 < parts.length) {
    return parts[root + 1]
  }
  return parts.at(-2) ?? ""
}

/**
 * Which half a track is in: "tune" chooses the margin, "test" measures it.
 * FNV-1a over the file name, so a track's half never depends on the results
 * or on the order the library was read in.
 */
export function halfOf(file: string): "tune" | "test" {
  const name = file.split("/").at(-1) ?? file
  let hash = 0x811c9dc5
  for (let index = 0; index < name.length; index += 1) {
    hash ^= name.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash % 2 === 0 ? "tune" : "test"
}

/** The track's key for one chroma method and profile set, with a margin. */
export function keyWithMargin(
  row: ChromaRow,
  majorMargin: number,
  method: ChromaMethod,
  profiles: KeyProfileSet
): string | null {
  const variant = row.chromaByMethod?.[method]
  if (!variant) {
    return null
  }
  const segments = variant.segments.length > 0 ? variant.segments : [variant.chroma]
  return toCamelot(detectKeyByVote(segments, profiles, majorMargin)?.key ?? null)
}

/** Same tonic, minor: 8A stays 8A, 11B (A major) becomes 8A. */
export function parallelMinor(key: string | null): string | null {
  const position = parseCamelot(toCamelot(key))
  if (!position) {
    return null
  }
  if (position.ring === "A") {
    return `${position.num}A`
  }
  return `${((position.num - 4 + 12) % 12) + 1}A`
}

export interface Tally {
  n: number
  counts: Record<KeyRelation, number>
  /** Exact plus parallel: the tonic was right, whatever the mode. */
  tonic: number
  /** Tracks Traktor calls major, and how many of those came out exact. */
  majors: { n: number; exact: number }
  /** Tracks Traktor calls minor, and how many of those came out exact. */
  minors: { n: number; exact: number }
  /** How many answers were minor. */
  saidMinor: number
  noAnswer: number
}

/** Agreement of `answer(row)` with Traktor over `rows`. */
export function tally(
  rows: readonly ChromaRow[],
  answer: (row: ChromaRow) => string | null
): Tally {
  const counts = Object.fromEntries(KEY_RELATIONS.map((relation) => [relation, 0])) as Record<
    KeyRelation,
    number
  >
  const result: Tally = {
    n: rows.length,
    counts,
    tonic: 0,
    majors: { n: 0, exact: 0 },
    minors: { n: 0, exact: 0 },
    saidMinor: 0,
    noAnswer: 0,
  }

  for (const row of rows) {
    const detected = answer(row)
    const reference = parseCamelot(toCamelot(row.traktorKey))
    const relation = classifyKeyRelation(detected, row.traktorKey)
    const group = reference?.ring === "B" ? result.majors : result.minors

    group.n += 1
    if (parseCamelot(toCamelot(detected))?.ring === "A") {
      result.saidMinor += 1
    }
    if (relation === null) {
      result.noAnswer += 1
      continue
    }
    counts[relation] += 1
    if (relation === "exact") {
      group.exact += 1
    }
    if (relation === "exact" || relation === "parallel") {
      result.tonic += 1
    }
  }

  return result
}

/** Margins tried: 0 to 0.3 in steps of 0.005, in correlation units. */
export const MARGIN_GRID: readonly number[] = Array.from(
  { length: 61 },
  (_, index) => Math.round(index * 5) / 1000
)

/**
 * The margin with the most exact answers on `rows`; the smallest such margin
 * when several tie, so a flat stretch of the curve picks the least change.
 */
export function chooseMargin(
  rows: readonly ChromaRow[],
  grid: readonly number[],
  answer: (row: ChromaRow, margin: number) => string | null
): { margin: number; exact: number; curve: Array<{ margin: number; exact: number; majors: number }> } {
  const curve = grid.map((margin) => {
    const result = tally(rows, (row) => answer(row, margin))
    return { margin, exact: result.counts.exact, majors: result.majors.exact }
  })

  let best = curve[0]
  for (const point of curve) {
    if (point.exact > best.exact) {
      best = point
    }
  }

  return { margin: best.margin, exact: best.exact, curve }
}

/**
 * Exact two-sided sign test on paired outcomes: `wins` tracks only A got right,
 * `losses` tracks only B got right.
 */
export function signTest(wins: number, losses: number): number {
  const n = wins + losses
  if (n === 0) {
    return 1
  }
  const k = Math.min(wins, losses)
  let logChoose = 0
  let tail = 0
  for (let i = 0; i <= k; i += 1) {
    if (i > 0) {
      logChoose += Math.log(n - i + 1) - Math.log(i)
    }
    tail += Math.exp(logChoose - n * Math.LN2)
  }
  return Math.min(1, 2 * tail)
}

/** Paired comparison of two answer functions: tracks only one gets exact. */
export function pairedExact(
  rows: readonly ChromaRow[],
  a: (row: ChromaRow) => string | null,
  b: (row: ChromaRow) => string | null
): { wins: number; losses: number; p: number } {
  let wins = 0
  let losses = 0
  for (const row of rows) {
    const left = classifyKeyRelation(a(row), row.traktorKey) === "exact"
    const right = classifyKeyRelation(b(row), row.traktorKey) === "exact"
    if (left && !right) wins += 1
    if (right && !left) losses += 1
  }
  return { wins, losses, p: signTest(wins, losses) }
}

/**
 * Exact agreement averaged over Traktor's two modes: the mean of "right on its
 * majors" and "right on its minors". Blind to the base rate, so a rule that
 * only bets on the common mode can't raise it. Saying minor to everything
 * scores half its minor rate.
 */
export function balancedExact(result: Tally): number {
  const rate = (group: { n: number; exact: number }) =>
    group.n === 0 ? 0 : group.exact / group.n
  return (rate(result.majors) + rate(result.minors)) / 2
}

/**
 * How much more major than minor a track sounds to the detector: per window,
 * the best major correlation minus the best minor one, averaged. Negative
 * when minor fits better. The margin is a threshold on this, window by window.
 */
export function modeGap(
  row: ChromaRow,
  method: ChromaMethod,
  profiles: KeyProfileSet
): number | null {
  const variant = row.chromaByMethod?.[method]
  if (!variant) {
    return null
  }
  const segments = variant.segments.length > 0 ? variant.segments : [variant.chroma]
  const gaps: number[] = []
  for (const segment of segments) {
    const candidates = keyCandidates(segment, profiles)
    if (!candidates) continue
    const best = (scale: "major" | "minor") =>
      Math.max(...candidates.filter((c) => c.scale === scale).map((c) => c.confidence))
    gaps.push(best("major") - best("minor"))
  }
  return gaps.length === 0 ? null : gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length
}

/**
 * Area under the ROC curve of `score` as a detector of Traktor's major keys:
 * the chance that a random Traktor-major track scores above a random minor
 * one (ties count half). 0.5 is no signal at all. A margin is a threshold on a
 * score, so it can only trade majors for minors along this curve; how far
 * above 0.5 the curve sits is all the mode information there is to trade.
 */
export function majorAuc(
  rows: readonly ChromaRow[],
  score: (row: ChromaRow) => number | null
): number {
  const majors: number[] = []
  const minors: number[] = []
  for (const row of rows) {
    const value = score(row)
    const ring = parseCamelot(toCamelot(row.traktorKey))?.ring
    if (value === null || !ring) continue
    ;(ring === "B" ? majors : minors).push(value)
  }
  if (majors.length === 0 || minors.length === 0) {
    return 0.5
  }
  let above = 0
  for (const major of majors) {
    for (const minor of minors) {
      above += major > minor ? 1 : major === minor ? 0.5 : 0
    }
  }
  return above / (majors.length * minors.length)
}
