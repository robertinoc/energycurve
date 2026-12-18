/**
 * Where a track's stored key came from, and who may replace it.
 *
 * `tracks.musical_key` used to be text with no provenance. The key that came
 * from the DJ's Rekordbox, the one typed into the form, and the one our
 * detector guessed all looked the same, and "Measure the audio" overwrote any
 * of them with the detector's answer. That answer agrees with Traktor on about
 * 35 % of tracks (docs/key-accuracy-2026-12-07.md), so a DJ who measured a set
 * imported from their own library could lose a key they trusted to a guess.
 *
 * Migration 0037 adds `tracks.musical_key_source`, and every path that writes a
 * key now says which of these it is.
 */

export const MUSICAL_KEY_SOURCES = [
  /** From the DJ software's export: Rekordbox XML/TXT, Traktor NML, CSV. */
  "import",
  /** From the audio file's own key tag (ID3 TKEY and its equivalents). */
  "file_tag",
  /** Estimated by our detector from the audio, in the browser. */
  "detected",
  /** From a third-party lookup by artist and title. */
  "lookup",
  /** Typed by the DJ in the track form. */
  "manual",
] as const

export type MusicalKeySource = (typeof MUSICAL_KEY_SOURCES)[number]

export function isMusicalKeySource(value: unknown): value is MusicalKeySource {
  return MUSICAL_KEY_SOURCES.includes(value as MusicalKeySource)
}

/**
 * The stored keys a write from `source` may replace, besides an empty one.
 *
 * Only a detected key is replaceable, and only by measuring again: a newer
 * detection, or the file's own tag, which ranks above a detection. Everything
 * else is protected, including rows written before 0037, whose source is null:
 * nobody knows where those came from, so they are treated as the DJ's.
 *
 * A lookup fills empty keys only. A crowd-sourced key is not known to be better
 * than a detection, so it doesn't get to replace one.
 */
export function replaceableKeySources(
  source: MusicalKeySource
): readonly MusicalKeySource[] {
  return source === "detected" || source === "file_tag" ? ["detected"] : []
}

/**
 * The key "Measure the audio" offers for one file: the tag first, then the
 * detection. Both arrive already normalized; null means the file had neither.
 */
export function chooseMeasuredKey(input: {
  taggedKey: string | null
  detectedKey: string | null
}): { musicalKey: string; source: MusicalKeySource } | null {
  if (input.taggedKey) {
    return { musicalKey: input.taggedKey, source: "file_tag" }
  }

  if (input.detectedKey) {
    return { musicalKey: input.detectedKey, source: "detected" }
  }

  return null
}

/** The source to store next to a key a write path is about to insert. */
export function sourceForKey(
  musicalKey: string | null | undefined,
  source: MusicalKeySource | null | undefined
): MusicalKeySource | null {
  return musicalKey ? (source ?? null) : null
}

/**
 * True when the stored key is our detector's estimate (decision of 17/12/2026,
 * PR 2 point 4). An estimate is shown in the CSV and on the set sheet, marked
 * as such, and never written into a file meant for the DJ's library: the
 * Rekordbox XML and Traktor NML leave the key empty for it.
 *
 * Null (rows from before 0037) is not an estimate: those keys are handled as
 * they always were.
 */
export function isEstimatedKey(source: string | null | undefined): boolean {
  return source === "detected"
}
