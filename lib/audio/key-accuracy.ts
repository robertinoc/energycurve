/**
 * Key-detection accuracy against a DJ's own references, measured outside the
 * browser.
 *
 * The harness at /backstage/audio-spike measures the same thing, but a run there
 * is a person dragging files onto a page and transcribing a matrix — so it has
 * happened on 23 files, once. scripts/key-accuracy.mjs runs the product's own
 * worker and key detector (nothing here re-implements either) over a folder or a
 * Traktor NML, and this module turns the answers into the numbers a decision
 * needs.
 *
 * A reference is somebody else's detector, not ground truth. Traktor's
 * MUSICAL_KEY and the file's own key tag disagree with each other on real
 * libraries, so every figure here is agreement with a reference and the report
 * says how far the two references agree before quoting either.
 *
 * Pure: no file system, no audio decoding. Those live in the script.
 */

import { XMLParser } from "fast-xml-parser"

import {
  musicalKeyValueToOpenKey,
  parseCamelot,
  toCamelot,
} from "@/lib/music/camelot"
import { inspectXmlDocument } from "@/lib/playlists/xml-guard"
import { DEFAULT_KEY_VARIANT_ID } from "./analysis-types"

/**
 * How a detected key relates to the reference.
 *
 * - **exact** — same Camelot position.
 * - **relative** — same key signature, other mode (Am ↔ C, `8A ↔ 8B`). The
 *   notes are identical; only the tonal centre differs.
 * - **fifth** — one step round the wheel on the same ring (Am ↔ Em or Dm). Tonic
 *   and dominant share most of their pitch content: the classic detector error.
 * - **parallel** — same tonic, other mode (Am ↔ A, `8A ↔ 11B`).
 * - **other** — none of the above.
 *
 * The four are disjoint by construction, so the order they're tested in doesn't
 * matter. A fifth *across* rings (Am ↔ G) counts as other: it is two steps of
 * relationship, and folding it into "fifth" would flatter the detector.
 */
export type KeyRelation = "exact" | "relative" | "fifth" | "parallel" | "other"

export const KEY_RELATIONS: readonly KeyRelation[] = [
  "exact",
  "relative",
  "fifth",
  "parallel",
  "other",
]

/**
 * Null when either side can't be read as a key, so an unreadable tag is counted
 * as unlabelled rather than as an error.
 */
export function classifyKeyRelation(
  detected: string | null | undefined,
  reference: string | null | undefined
): KeyRelation | null {
  const a = parseCamelot(toCamelot(detected))
  const b = parseCamelot(toCamelot(reference))

  if (!a || !b) {
    return null
  }

  if (a.ring === b.ring) {
    if (a.num === b.num) {
      return "exact"
    }
    const distance = (a.num - b.num + 12) % 12
    return distance === 1 || distance === 11 ? "fifth" : "other"
  }

  if (a.num === b.num) {
    return "relative"
  }

  // Parallel keys sit three hours apart: Am is 8A, A major is 11B.
  const minor = a.ring === "A" ? a : b
  const major = a.ring === "A" ? b : a
  return major.num === ((minor.num + 2) % 12) + 1 ? "parallel" : "other"
}

/** One track of a Traktor NML: where the file is and what Traktor said. */
export interface NmlReference {
  /** Traktor's location key, VOLUME + DIR + FILE, as the NML stores it. */
  location: string
  /** Absolute paths the location could resolve to, most likely first. */
  paths: string[]
  artist: string
  title: string
  /**
   * Traktor's own analysis (MUSICAL_KEY VALUE), as Open Key. This is the
   * "Traktor key" — it exists for every analysed track.
   */
  traktorKey: string | null
  /**
   * INFO KEY, the text key Traktor read from the file's tag. Only present when
   * some tagger wrote one, and not necessarily the same answer as traktorKey.
   */
  textKey: string | null
}

const nmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  isArray: (name) => name === "ENTRY",
})

interface RawEntry {
  "@_TITLE"?: string
  "@_ARTIST"?: string
  LOCATION?: { "@_DIR"?: string; "@_FILE"?: string; "@_VOLUME"?: string }
  INFO?: { "@_KEY"?: string }
  MUSICAL_KEY?: { "@_VALUE"?: string }
}

/**
 * Traktor writes directories with "/:" separators ("/:Users/:me/:Music/:").
 * The volume is the startup disk for most libraries, in which case the path is
 * absolute as-is; on an external disk it lives under /Volumes. Both are offered
 * and the caller keeps whichever exists.
 */
export function nmlLocationToPaths(
  volume: string,
  dir: string,
  file: string
): string[] {
  const path = `${dir.replace(/\/:/g, "/")}${file}`
  const absolute = path.startsWith("/") ? path : `/${path}`
  return volume ? [absolute, `/Volumes/${volume}${absolute}`] : [absolute]
}

/**
 * Every collection entry of an NML, with both of Traktor's keys.
 *
 * Reads the COLLECTION, not a playlist: a set exported from Traktor carries its
 * tracks there, and a full collection.nml is the whole library. Refuses the same
 * hostile documents the import refuses (see lib/playlists/xml-guard.ts).
 */
export function readNmlReferences(xml: string): NmlReference[] {
  if (!inspectXmlDocument(xml).ok) {
    throw new Error("This XML file has a structure we refuse to parse.")
  }

  const doc = nmlParser.parse(xml) as {
    NML?: { COLLECTION?: { ENTRY?: RawEntry[] } }
  }

  if (!doc.NML) {
    throw new Error("Not a Traktor NML export.")
  }

  const references: NmlReference[] = []

  for (const entry of doc.NML.COLLECTION?.ENTRY ?? []) {
    const volume = entry.LOCATION?.["@_VOLUME"] ?? ""
    const dir = entry.LOCATION?.["@_DIR"] ?? ""
    const file = entry.LOCATION?.["@_FILE"] ?? ""

    if (!file) {
      continue
    }

    const numeric = entry.MUSICAL_KEY?.["@_VALUE"]
    const textKey = String(entry.INFO?.["@_KEY"] ?? "").trim()

    references.push({
      location: `${volume}${dir}${file}`,
      paths: nmlLocationToPaths(volume, dir, file),
      artist: String(entry["@_ARTIST"] ?? "").trim(),
      title: String(entry["@_TITLE"] ?? "").trim(),
      traktorKey:
        numeric === undefined || numeric === ""
          ? null
          : musicalKeyValueToOpenKey(Number.parseInt(String(numeric), 10)),
      textKey: textKey || null,
    })
  }

  return references
}

/** Which reference a comparison is against. */
export type ReferenceSource = "traktor" | "tag"

/** One analysed file: the references it had and every variant's answer. */
export interface KeyAccuracyRow {
  file: string
  /** Traktor's MUSICAL_KEY for this file, when it came from an NML. */
  traktorKey: string | null
  /** The key tag in the file itself, as music-metadata reads it. */
  tagKey: string | null
  /** "method|profiles" → detected key, exactly as analyze-track.ts records it. */
  keyByVariant: Record<string, string | null>
  /** Set when the file could not be decoded or analysed. */
  error: string | null
}

export interface VariantSummary {
  variant: string
  chroma: string
  profiles: string
  /** Analysed files with a readable reference: the denominator. */
  comparable: number
  counts: Record<KeyRelation, number>
  /** Analysed files with no reference, or one that isn't a key. */
  unlabelled: number
  /** Comparable files where this variant returned no key at all. */
  noAnswer: number
  /**
   * Distinct answers over every analysed file. Kept next to the hit rate for the
   * reason spike-report.ts gives: a variant that answers Am for most of a library
   * can score respectably while having stopped telling tracks apart.
   */
  distinctKeys: number
  topKey: { key: string; count: number } | null
}

function referenceOf(row: KeyAccuracyRow, source: ReferenceSource) {
  return source === "traktor" ? row.traktorKey : row.tagKey
}

function hasReadableKey(value: string | null): value is string {
  return parseCamelot(toCamelot(value)) !== null
}

/**
 * Per-variant accuracy against one reference, best exact rate first, ties broken
 * by the variant name so the order is stable between runs.
 */
export function summarizeKeyAccuracy(
  rows: readonly KeyAccuracyRow[],
  source: ReferenceSource
): VariantSummary[] {
  const analysed = rows.filter((row) => row.error === null)
  const variants = new Set<string>()
  for (const row of analysed) {
    for (const variant of Object.keys(row.keyByVariant)) {
      variants.add(variant)
    }
  }

  const summaries = [...variants].map((variant): VariantSummary => {
    const [chroma, profiles] = variant.split("|")
    const counts = Object.fromEntries(
      KEY_RELATIONS.map((relation) => [relation, 0])
    ) as Record<KeyRelation, number>
    let comparable = 0
    let unlabelled = 0
    let noAnswer = 0
    const answers = new Map<string, number>()

    for (const row of analysed) {
      const detected = row.keyByVariant[variant] ?? null
      if (detected) {
        // Counted by Camelot position, so "D#m" and "Ebm" are one answer.
        const position = toCamelot(detected) ?? detected
        answers.set(position, (answers.get(position) ?? 0) + 1)
      }

      const reference = referenceOf(row, source)
      if (!hasReadableKey(reference)) {
        unlabelled += 1
        continue
      }

      comparable += 1
      const relation = classifyKeyRelation(detected, reference)
      if (relation === null) {
        noAnswer += 1
      } else {
        counts[relation] += 1
      }
    }

    let topKey: VariantSummary["topKey"] = null
    for (const [key, count] of answers) {
      if (!topKey || count > topKey.count) {
        topKey = { key, count }
      }
    }

    return {
      variant,
      chroma,
      profiles,
      comparable,
      counts,
      unlabelled,
      noAnswer,
      distinctKeys: answers.size,
      topKey,
    }
  })

  const rate = (summary: VariantSummary) =>
    summary.comparable > 0 ? summary.counts.exact / summary.comparable : 0

  return summaries.sort(
    (left, right) =>
      rate(right) - rate(left) || left.variant.localeCompare(right.variant)
  )
}

/**
 * How far the two references agree with each other, on files that have both.
 *
 * The ceiling any detector can be measured against: if Traktor and the tag
 * agree on 60% of tracks, a detector that "scores" 60% against either is as
 * good as the references can show, not 60% accurate.
 */
export function compareReferences(rows: readonly KeyAccuracyRow[]): {
  both: number
  counts: Record<KeyRelation, number>
} {
  const counts = Object.fromEntries(
    KEY_RELATIONS.map((relation) => [relation, 0])
  ) as Record<KeyRelation, number>
  let both = 0

  for (const row of rows) {
    const relation = classifyKeyRelation(row.tagKey, row.traktorKey)
    if (relation !== null) {
      both += 1
      counts[relation] += 1
    }
  }

  return { both, counts }
}

function percent(part: number, whole: number): string {
  return whole > 0 ? `${Math.round((part / whole) * 100)}%` : "n/a"
}

/**
 * A summary as a Markdown table, pasteable into a report as-is. The product's
 * default variant is marked, read from DEFAULT_KEY_VARIANT rather than written
 * here, so a report can't call the wrong row "the default".
 */
export function formatKeyAccuracyTable(summaries: VariantSummary[]): string {
  const header = [
    "| Variant | Exact | Relative | Fifth | Parallel | Other | No answer | Unlabelled | Distinct keys (top) |",
    "|---|---|---|---|---|---|---|---|---|",
  ]

  const lines = summaries.map((summary) => {
    const cell = (relation: KeyRelation) =>
      `${summary.counts[relation]} (${percent(summary.counts[relation], summary.comparable)})`
    const top = summary.topKey
      ? `${summary.distinctKeys} (${summary.topKey.key} ×${summary.topKey.count})`
      : "0"

    const name = `${summary.chroma} + ${summary.profiles}${summary.variant === DEFAULT_KEY_VARIANT_ID ? " (default)" : ""}`

    return `| ${name} | **${summary.counts.exact}/${summary.comparable} (${percent(summary.counts.exact, summary.comparable)})** | ${cell("relative")} | ${cell("fifth")} | ${cell("parallel")} | ${cell("other")} | ${summary.noAnswer} | ${summary.unlabelled} | ${top} |`
  })

  return [...header, ...lines].join("\n")
}
