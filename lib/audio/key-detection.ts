/**
 * Key detection from a chroma vector, via the Krumhansl-Schmuckler algorithm.
 *
 * Written here rather than pulled from a library on purpose: every off-the-shelf
 * key detector we evaluated is copyleft (Essentia is AGPL-3.0, aubio is GPL-3.0),
 * which a closed-source commercial product can't ship. K-S is a published
 * algorithm — correlate the track's average pitch-class distribution against 24
 * reference key profiles and take the best match — so implementing it keeps us
 * on MIT-only dependencies. See docs/spike-browser-audio-analysis.md.
 */

import {
  CHROMA_METHODS,
  DEFAULT_KEY_VARIANT,
  DEFAULT_MAJOR_MARGIN,
  type ChromaMethod,
  type ChromaVariant,
} from "./analysis-types"

/** Pitch-class names, index 0 = C, matching Meyda's chroma bin order. */
const PITCH_CLASSES = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
] as const

/**
 * Reference key profiles: the expected prominence of each scale degree relative
 * to a tonic. Index 0 is the tonic.
 *
 * Two sets, selectable, because which one is right here is an empirical question
 * we have not yet answered — and the spike says the answer matters. Key detection
 * currently sits at **21% (3/14)** against Mixed In Key tags, and the failures are
 * consistently *major/minor confusion*: a plausible tonic with the wrong mode.
 * Since the only thing that distinguishes a major from a minor candidate is the
 * shape of these two vectors, they are the prime suspect.
 *
 * - **krumhansl** — Krumhansl & Kessler probe-tone ratings, from Krumhansl (1990),
 *   *Cognitive Foundations of Musical Pitch*. Gathered by asking listeners how well
 *   a probe tone fitted a preceding context, using Western *classical* material.
 *   The current default, and the profile the 21% was measured with.
 * - **temperley** — Temperley's Kostka-Payne-derived profiles (*Music and
 *   Probability*, 2007), estimated from note counts in a corpus of tonal music
 *   rather than from listener ratings. Widely reported to separate the modes more
 *   sharply, which is exactly the axis we are failing on.
 *
 * Not defaulted to `temperley` on that reputation alone. Correlation is
 * scale-invariant, so only the *shape* of each vector matters here — but which
 * shape wins on bass-heavy dance music is for the harness to measure, not for this
 * comment to assert. See docs/spike-browser-audio-analysis.md.
 */
export const KEY_PROFILES = {
  krumhansl: {
    major: [
      6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88,
    ],
    minor: [
      6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17,
    ],
  },
  temperley: {
    major: [
      0.748, 0.06, 0.488, 0.082, 0.67, 0.46, 0.096, 0.715, 0.104, 0.366, 0.057,
      0.4,
    ],
    minor: [
      0.712, 0.084, 0.474, 0.618, 0.049, 0.46, 0.105, 0.747, 0.404, 0.067,
      0.133, 0.33,
    ],
  },
} as const

export type KeyProfileSet = keyof typeof KEY_PROFILES

/**
 * A pair of profiles given by value instead of by name: index 0 is the tonic,
 * 12 weights per mode. Exists so a measurement can try profiles that are not in
 * KEY_PROFILES — the ones derived from a library in
 * lib/audio/key-profile-derivation.ts — through the detector's own lines rather
 * than a copy of them. The product never passes one: it names a set.
 *
 * Kept out of KEY_PROFILES on purpose. Every name there is a column of
 * `detectKeysByVariant`, computed on every analysed track; a profile only a
 * script measures shouldn't cost the product a column.
 */
export interface KeyProfilePair {
  readonly major: readonly number[]
  readonly minor: readonly number[]
}

/** A named set from KEY_PROFILES, or a pair given by value. */
export type KeyProfiles = KeyProfileSet | KeyProfilePair

function resolveProfiles(profiles: KeyProfiles): KeyProfilePair {
  if (typeof profiles === "string") {
    return KEY_PROFILES[profiles]
  }
  for (const scale of ["major", "minor"] as const) {
    const profile = profiles[scale]
    if (profile.length !== 12 || !profile.every((value) => Number.isFinite(value))) {
      throw new RangeError(`a ${scale} key profile needs 12 finite weights`)
    }
  }
  return profiles
}

/**
 * What the detector uses when a caller doesn't choose: the profile half of
 * DEFAULT_KEY_VARIANT, which is where the choice and its reason live.
 */
export const DEFAULT_KEY_PROFILES: KeyProfileSet = DEFAULT_KEY_VARIANT.keyProfiles

export interface DetectedKey {
  /** Musical key in the notation `lib/music/camelot.ts` accepts, e.g. "Am", "F#". */
  key: string
  scale: "major" | "minor"
  /** Pearson correlation of the winning profile, roughly 0…1. */
  confidence: number
  /**
   * Gap between the best and second-best candidate. A tiny margin means the
   * track is tonally ambiguous and the answer shouldn't be trusted, even when
   * `confidence` looks healthy.
   */
  margin: number
}

function pearson(a: readonly number[], b: readonly number[]): number {
  const n = a.length
  let sumA = 0
  let sumB = 0

  for (let i = 0; i < n; i += 1) {
    sumA += a[i]
    sumB += b[i]
  }

  const meanA = sumA / n
  const meanB = sumB / n

  let covariance = 0
  let varianceA = 0
  let varianceB = 0

  for (let i = 0; i < n; i += 1) {
    const deltaA = a[i] - meanA
    const deltaB = b[i] - meanB
    covariance += deltaA * deltaB
    varianceA += deltaA * deltaA
    varianceB += deltaB * deltaB
  }

  const denominator = Math.sqrt(varianceA * varianceB)
  // A flat vector (silence, or a perfectly even spectrum) has no variance and
  // therefore no correlation to report.
  return denominator === 0 ? 0 : covariance / denominator
}

/**
 * A usable major margin: finite and not negative. Anything else is a caller's
 * mistake, and quietly treating it as 0 would make a measurement of the margin
 * measure no margin at all.
 */
function checkedMajorMargin(majorMargin: number): number {
  if (!Number.isFinite(majorMargin) || majorMargin < 0) {
    throw new RangeError(`majorMargin must be a finite number ≥ 0, got ${majorMargin}`)
  }
  return majorMargin
}

/**
 * All 24 keys with their Pearson correlation against `chroma`, C major first,
 * then C minor, C# major… (`margin` is 0 on each). Null when the vector
 * carries no usable information (all zeros, wrong length, or NaN).
 *
 * Exported so the calibration of the major margin
 * (lib/audio/key-margin-calibration.ts) reads the same correlations the
 * detector ranks, rather than a copy of them.
 */
export function keyCandidates(
  chroma: readonly number[] | Float32Array,
  profiles: KeyProfiles = DEFAULT_KEY_PROFILES
): DetectedKey[] | null {
  if (chroma.length !== 12) {
    return null
  }

  const values = Array.from(chroma, (value) => (Number.isFinite(value) ? value : 0))
  const total = values.reduce((sum, value) => sum + value, 0)

  if (total <= 0) {
    return null
  }

  const pair = resolveProfiles(profiles)
  const candidates: DetectedKey[] = []

  for (let tonic = 0; tonic < 12; tonic += 1) {
    for (const scale of ["major", "minor"] as const) {
      const profile = pair[scale]
      // Expected energy at pitch class p, for this tonic.
      const expected = values.map(
        (_, pitchClass) => profile[(pitchClass - tonic + 12) % 12]
      )

      candidates.push({
        key: PITCH_CLASSES[tonic] + (scale === "minor" ? "m" : ""),
        scale,
        confidence: pearson(values, expected),
        margin: 0,
      })
    }
  }

  return candidates
}

/**
 * Picks the best-matching key for an averaged chroma vector.
 *
 * `chroma` must hold 12 non-negative energies, index 0 = C. Returns null when
 * the vector carries no usable information (all zeros, wrong length, or NaN).
 *
 * `majorMargin` handicaps the 12 major candidates by that much correlation, so
 * a major key wins only when it fits more than `majorMargin` better than the
 * best minor key. It exists because the detector's dominant error on dance
 * music is calling a minor track major (169 of the 182 same-tonic mode errors
 * on 715 tracks, docs/key-accuracy-2026-12-07.md). 0 reproduces plain K-S
 * exactly; ties keep the order of the plain answer. `confidence` stays the
 * raw correlation; `margin` is measured after the handicap, between the two
 * candidates that actually competed.
 */
export function detectKeyFromChroma(
  chroma: readonly number[] | Float32Array,
  profiles: KeyProfiles = DEFAULT_KEY_PROFILES,
  majorMargin: number = DEFAULT_MAJOR_MARGIN
): DetectedKey | null {
  const handicap = checkedMajorMargin(majorMargin)
  const candidates = keyCandidates(chroma, profiles)

  if (!candidates) {
    return null
  }

  const score = (candidate: DetectedKey) =>
    candidate.confidence - (candidate.scale === "major" ? handicap : 0)

  // Array.prototype.sort is stable, so equal scores keep the push order above:
  // with no handicap this is exactly the ranking it always was.
  candidates.sort((left, right) => score(right) - score(left))

  const [best, runnerUp] = candidates
  return {
    ...best,
    margin: score(best) - (runnerUp ? score(runnerUp) : 0),
  }
}

export interface VotedKey extends DetectedKey {
  /**
   * Share of segments that chose this key, 0…1.
   *
   * This is the honest confidence signal, and the reason voting exists. Pearson
   * correlation against an averaged chroma routinely reported 0.4–0.85 while being
   * *wrong about the mode* — high confidence in the wrong answer, because averaging
   * a whole track flattens exactly the tonal movement that would have exposed the
   * disagreement. Agreement can't do that: three windows that each pick a different
   * key report 0.33 and say so.
   */
  agreement: number
  /** Segments that produced a usable vote. */
  segmentsCounted: number
}

/**
 * Picks a key by letting each analysed window vote, instead of averaging the whole
 * track into one chroma and reading that.
 *
 * The spike's second recommended fix. A DJ track is not tonally uniform — an intro
 * can be atonal percussion, a breakdown can borrow from the relative major — so one
 * average over five minutes is a summary of things that disagree, and it produces a
 * confident answer with no way to tell that they disagreed.
 *
 * Winner is the most-voted key, broken by summed confidence when votes tie. The
 * returned `confidence` and `margin` are the winner's mean across the segments that
 * chose it, so they describe the answer rather than an artefact of averaging.
 *
 * Falls back to a single detection when there's only one segment, which keeps a
 * short track — analysed whole, see sample-windows.ts — behaving exactly as before.
 */
export function detectKeyByVote(
  segments: readonly (readonly number[] | Float32Array)[],
  profiles: KeyProfiles = DEFAULT_KEY_PROFILES,
  majorMargin: number = DEFAULT_MAJOR_MARGIN
): VotedKey | null {
  const votes = segments
    .map((chroma) => detectKeyFromChroma(chroma, profiles, majorMargin))
    .filter((vote): vote is DetectedKey => vote !== null)

  if (votes.length === 0) {
    return null
  }

  const tally = new Map<string, DetectedKey[]>()
  for (const vote of votes) {
    const existing = tally.get(vote.key)
    if (existing) {
      existing.push(vote)
    } else {
      tally.set(vote.key, [vote])
    }
  }

  const ranked = [...tally.values()].sort((left, right) => {
    if (right.length !== left.length) {
      return right.length - left.length
    }
    // Same number of votes: the key its voters were more sure of wins.
    const sum = (group: DetectedKey[]) =>
      group.reduce((total, vote) => total + vote.confidence, 0)
    return sum(right) - sum(left)
  })

  const winner = ranked[0]
  const mean = (pick: (vote: DetectedKey) => number) =>
    winner.reduce((total, vote) => total + pick(vote), 0) / winner.length

  return {
    key: winner[0].key,
    scale: winner[0].scale,
    confidence: mean((vote) => vote.confidence),
    margin: mean((vote) => vote.margin),
    agreement: winner.length / votes.length,
    segmentsCounted: votes.length,
  }
}

/**
 * Every (chroma method × key profile set) answer for one track, keyed
 * "method|profiles" — the matrix the harness reports. The major margin applies
 * to every cell, so the default's cell is the answer the product gives.
 *
 * Lives here, rather than inline in analyze-track.ts, so the browser import and
 * the command-line measurement (scripts/key-accuracy.mjs) run the same lines: a
 * measurement taken through a copy of this loop would measure the copy.
 *
 * A variant with no per-window profiles votes with its whole-track profile alone,
 * which is what a short track analysed whole produces.
 */
export function detectKeysByVariant(
  variants: Record<ChromaMethod, ChromaVariant>,
  majorMargin: number = DEFAULT_MAJOR_MARGIN
): Record<string, string | null> {
  const keys: Record<string, string | null> = {}

  for (const method of CHROMA_METHODS) {
    const variant = variants[method]
    const segments =
      variant.chromaSegments.length > 0
        ? variant.chromaSegments
        : [variant.chroma]

    for (const profiles of Object.keys(KEY_PROFILES) as KeyProfileSet[]) {
      keys[`${method}|${profiles}`] =
        detectKeyByVote(segments, profiles, majorMargin)?.key ?? null
    }
  }

  return keys
}
