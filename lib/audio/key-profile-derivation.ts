/**
 * Key profiles derived from a library's own chroma: option C of
 * docs/key-accuracy-mode-2026-12-08.md, measured in
 * docs/key-accuracy-edm-profiles-2026-12-16.md.
 *
 * The published electronic-music profiles (Faraldo, Gómez, Jordà & Herrera,
 * ECIR 2016; Faraldo, Jordà & Herrera, AES 2017) could not be checked against
 * the publications' numbers: the 2017 paper draws them as a figure with no
 * values, and the 2016 paper and the 2017 thesis could not be read from here.
 * So nothing in this file comes from them except the *method*, which the 2017
 * paper describes in prose (§3.1, p. 3): the per-mode median of the pitch-class
 * profiles of tracks with a known key, each rotated to its tonic, and a "gated"
 * variant with the four lowest weights of each mode set to zero. No code from
 * the authors' repositories (built on Essentia, AGPL) was read.
 *
 * What comes out is a profile of **this** library — Robertino's, about 80 %
 * minor by Traktor's reckoning — measured against Traktor, which no one has
 * checked by ear. It overfits by construction: derive it on one half of the
 * tracks (`halfOf` in key-margin-calibration.ts) and judge it only on the
 * other.
 *
 * Pure: rows in, numbers out. scripts/key-edm-profiles.mjs does the reading.
 */

import { parseCamelot, toCamelot } from "@/lib/music/camelot"

import type { ChromaMethod } from "./analysis-types"
import type { KeyProfilePair } from "./key-detection"
import { isMusicTrack, type ChromaRow } from "./key-margin-calibration"

/** A Traktor key as a tonic pitch class (0 = C) and a mode, or null. */
export function tonicOf(key: string | null): { tonic: number; scale: "major" | "minor" } | null {
  const position = parseCamelot(toCamelot(key))
  if (!position) {
    return null
  }
  // Camelot 8B is C major and each step clockwise is a fifth (7 semitones);
  // the minor on the same number is the relative minor, 9 semitones above.
  const majorTonic = ((((position.num - 8) * 7) % 12) + 12) % 12
  return position.ring === "B"
    ? { tonic: majorTonic, scale: "major" }
    : { tonic: (majorTonic + 9) % 12, scale: "minor" }
}

/**
 * The chroma read from the tonic: index 0 is the tonic, 1 the semitone above
 * it, and so on. Rotating a C-based chroma of an A minor track by 9 gives the
 * shape of a minor profile.
 */
export function rotateToTonic(chroma: readonly number[], tonic: number): number[] {
  if (chroma.length !== 12 || !Number.isInteger(tonic)) {
    throw new RangeError("rotateToTonic needs 12 values and an integer tonic")
  }
  const shift = ((tonic % 12) + 12) % 12
  return chroma.map((_, index) => chroma[(index + shift) % 12])
}

/** Scaled so the largest weight is 1; null when there is nothing to scale. */
export function normalizeToMax(values: readonly number[]): number[] | null {
  if (values.length !== 12 || !values.every((value) => Number.isFinite(value) && value >= 0)) {
    return null
  }
  const max = Math.max(...values)
  return max > 0 ? values.map((value) => value / max) : null
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

export type ProfileAggregate = "mean" | "median"

export interface DerivedProfiles extends KeyProfilePair {
  /** Tracks that went into each mode. */
  tracks: { major: number; minor: number }
}

/**
 * The per-mode profile of `rows` for one chroma method. Each track counts once:
 * its windows are normalised to a maximum of 1, averaged, rotated to Traktor's
 * tonic and normalised again; then the tracks of each mode are combined weight
 * by weight (mean or median) and the result scaled to a maximum of 1. Rows that
 * aren't music tracks (isMusicTrack) or have no chroma for `method` are skipped.
 */
export function deriveProfiles(
  rows: readonly ChromaRow[],
  method: ChromaMethod,
  aggregate: ProfileAggregate
): DerivedProfiles {
  const byMode: Record<"major" | "minor", number[][]> = { major: [], minor: [] }

  for (const row of rows) {
    if (!isMusicTrack(row)) continue
    const reference = tonicOf(row.traktorKey)
    const variant = row.chromaByMethod?.[method]
    if (!reference || !variant) continue

    const windows = (variant.segments.length > 0 ? variant.segments : [variant.chroma])
      .map(normalizeToMax)
      .filter((window): window is number[] => window !== null)
    if (windows.length === 0) continue

    const mean = windows[0].map(
      (_, index) => windows.reduce((sum, window) => sum + window[index], 0) / windows.length
    )
    const rotated = normalizeToMax(rotateToTonic(mean, reference.tonic))
    if (rotated) {
      byMode[reference.scale].push(rotated)
    }
  }

  const combine = (profiles: number[][]): number[] => {
    if (profiles.length === 0) {
      throw new RangeError("no tracks to derive this mode's profile from")
    }
    const combined = Array.from({ length: 12 }, (_, index) => {
      const column = profiles.map((profile) => profile[index])
      return aggregate === "median"
        ? median(column)
        : column.reduce((sum, value) => sum + value, 0) / column.length
    })
    return normalizeToMax(combined) ?? combined
  }

  return {
    major: combine(byMode.major),
    minor: combine(byMode.minor),
    tracks: { major: byMode.major.length, minor: byMode.minor.length },
  }
}

/**
 * The profile with its `count` lowest weights set to 0 — the "gated" variant
 * the 2017 paper describes (four per mode). Ties at the cut keep the lower
 * scale degree. The tonic is never zeroed.
 */
export function gateProfile(profile: readonly number[], count = 4): number[] {
  const order = profile
    .map((value, index) => ({ value, index }))
    .filter(({ index }) => index !== 0)
    .sort((a, b) => a.value - b.value || b.index - a.index)
  const zeroed = new Set(order.slice(0, count).map(({ index }) => index))
  return profile.map((value, index) => (zeroed.has(index) ? 0 : value))
}

/** Both modes gated: see gateProfile. */
export function gateProfiles(pair: KeyProfilePair, count = 4): KeyProfilePair {
  return { major: gateProfile(pair.major, count), minor: gateProfile(pair.minor, count) }
}

/**
 * The rows of a `scripts/key-accuracy.mjs --json OUT --chroma` file, checked:
 * throws when the file isn't that shape or no music track carries chroma for
 * `method`, so a run without `--chroma` fails loudly instead of measuring
 * nothing.
 */
export function loadChromaRows(json: unknown, method: ChromaMethod): ChromaRow[] {
  const rows = (json as { rows?: unknown } | null)?.rows
  if (!Array.isArray(rows)) {
    throw new TypeError("expected the JSON of scripts/key-accuracy.mjs --json: an object with rows")
  }
  const music = (rows as ChromaRow[]).filter(
    (row) => row && typeof row.file === "string" && isMusicTrack(row)
  )
  const missing = music.filter((row) => !row.chromaByMethod?.[method])
  if (music.length === 0 || missing.length > 0) {
    throw new TypeError(
      `${missing.length} of ${music.length} music rows have no ${method} chroma: run key-accuracy.mjs with --chroma`
    )
  }
  return music
}
