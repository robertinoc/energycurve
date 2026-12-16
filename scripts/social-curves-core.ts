/**
 * The example set, read by the real engine, and drawn as SVG for social posts.
 *
 * Everything a post says about the curve comes from here: the same three calls
 * the analysis page makes (resolveTrackEnergies → analyzePlaylist →
 * buildRecommendations), the heuristic reorder (suggestReorder — never the AI
 * ordering, which costs a Claude call and is not deterministic), the Camelot
 * read of the order (assessHarmony) and the per-mix rating (rateTransitions).
 * Nothing is typed in by hand: change the rows in lib/product/example-set.ts
 * and every number and every image changes with them.
 *
 * Pure: no filesystem, no network, no clock. `scripts/social-curves.mjs` is the
 * CLI that writes the files; `tests/social-curves.test.ts` regenerates them in
 * memory and fails when the committed copies no longer match the engine.
 */

import {
  CONTEXT_DISPLAY_NAMES,
} from "@/lib/content/analysis-copy"
import { DASHBOARD_COPY } from "@/lib/content/dashboard-copy"
import { LEVEL_COPY } from "@/lib/content/harmonic-tools-copy"
import { analyzePlaylist } from "@/lib/engine/analysis"
import { resolveTrackEnergies } from "@/lib/engine/energy-score"
import { assessHarmony, type HarmonyAssessment } from "@/lib/engine/harmony"
import {
  buildRecommendations,
  suggestReorder,
} from "@/lib/engine/recommendations"
import { rateTransitions } from "@/lib/engine/transitions"
import type { HarmonicTier } from "@/lib/music/camelot"
import type { HarmonicLevel } from "@/lib/music/harmonic-transitions"
import {
  EXAMPLE_SET_CONTEXT,
  EXAMPLE_SET_GENRE,
  EXAMPLE_SET_IS_PLACEHOLDER,
  EXAMPLE_SET_TRACKS,
  type ExampleSetTrack,
} from "@/lib/product/example-set"
import {
  GENRE_LABELS,
  GENRE_TRANSITION_TOLERANCE_V2,
  type PlaylistContext,
  type SupportedGenre,
} from "@/lib/product/strategy"

export type SocialLocale = "en" | "es"
export const SOCIAL_LOCALES: readonly SocialLocale[] = ["es", "en"]

type Localized = Record<SocialLocale, string>

/** Brand kit v1 (docs/brand-kit/README.md, app/globals.css `--ec-*`). */
export const BRAND = {
  bg: "#08050F",
  sunken: "#0C0917",
  surface: "#14101F",
  raised: "#1C1730",
  violet: "#A24DE0",
  indigo: "#4C6EF5",
  midGradient: "#6A5CF0",
  cyan: "#22D3EE",
  /** Peaks / high energy ONLY. */
  magenta: "#F0348A",
  /** Warnings: sharp drops, flat zones. */
  amber: "#F5A524",
  text: "#F5F2FC",
  textMuted: "#ACA4C4",
  textDim: "#6E6788",
  border: "rgba(255,255,255,0.08)",
  borderStrong: "rgba(255,255,255,0.14)",
} as const

export interface SocialIssue {
  type: string
  severity: string
  trackPositions: number[]
  delta: number | null
  penaltyApplied: number
  title: Localized
  body: Localized
  action: Localized
}

export interface SocialTransition {
  from: number
  to: number
  fromKey: string | null
  toKey: string | null
  tier: HarmonicTier
  level: HarmonicLevel | null
  /** LEVEL_COPY's name for the move, or the dashboard's clash wording. */
  levelName: Localized
  verdict: "good" | "workable" | "rough"
  energyDelta: number
  energyExcess: number
  /** Signed tempo change as a share of the outgoing BPM, rounded to 0.1 %. */
  tempoPercent: number | null
  tempoBeyondMargin: boolean | null
  /** Original position of a track in the set that would fit better, if any. */
  betterFitPosition: number | null
}

export interface SocialFacts {
  source: {
    exampleSet: "lib/product/example-set.ts"
    script: "scripts/social-curves.mjs"
    engines: string[]
    note: string
  }
  set: {
    isPlaceholder: boolean
    genre: SupportedGenre
    genreLabel: string
    context: PlaylistContext
    contextLabel: Localized
    trackCount: number
    minutes: number
    tracks: Array<ExampleSetTrack & { position: number }>
  }
  analysis: {
    curve: number[]
    targetCurve: number[]
    setScore: number
    breakdown: {
      shapeFit: number
      dynamicsQuality: number
      endingQuality: number
      weights: { shape: number; dynamics: number; ending: number }
    }
    contextScores: Record<PlaylistContext, number>
    bestFitContext: PlaylistContext
    energyCoverage: { verdict: string; measuredShare: number; trackCount: number }
    genreTolerance: { rise: number; drop: number }
    issues: SocialIssue[]
  }
  harmony: HarmonyAssessment
  /** Per-mix rating. In the product this list is PRO+ (transition_suggestions). */
  transitions: SocialTransition[]
  reorder: {
    suggestedOrder: number[]
    setScore: number
    curve: number[]
    targetCurve: number[]
    rationale: Localized
    harmonyBefore: HarmonyAssessment | null
    harmonyAfter: HarmonyAssessment | null
    issueTypes: string[]
    /** Positions are slots in the suggested order, not original track numbers. */
    issues: Array<{ type: string; trackPositions: number[] }>
  } | null
}

const TRANSITION_COPY = DASHBOARD_COPY.transitions

/** The same keys the transition list maps each level to (components/playlists/transition-list.tsx). */
const LEVEL_KEY: Record<Exclude<HarmonicLevel, "perfect">, keyof typeof TRANSITION_COPY> = {
  boost_1: "levelBoost1",
  boost_2: "levelBoost2",
  boost_3: "levelBoost3",
  drop_1: "levelDrop1",
  drop_2: "levelDrop2",
  drop_3: "levelDrop3",
  mood: "levelMood",
}

function localized(entry: unknown): Localized {
  const value = entry as Localized
  return { en: value.en, es: value.es }
}

/**
 * What the product calls the move, in the transition list's own words: the
 * clash wording, the transition table's level name (with "second choice" when
 * the table lists it in brackets), or the direction-aware boost/drop wording.
 * A perfect match has no label in that list — it is never why a row is shown —
 * so it takes the harmonic tools' name for it.
 */
function levelName(mix: {
  tier: HarmonicTier
  level: HarmonicLevel | null
  option: string | null
  direction: string
}): Localized {
  if (mix.tier === "clash") {
    return localized(TRANSITION_COPY.tierClash)
  }
  if (mix.level === "perfect") {
    return { en: LEVEL_COPY.perfect.name.en, es: LEVEL_COPY.perfect.name.es }
  }
  if (mix.level) {
    const label = localized(TRANSITION_COPY[LEVEL_KEY[mix.level]])
    if (mix.option === "secondary") {
      const secondary = localized(TRANSITION_COPY.levelSecondary)
      return { en: `${label.en} (${secondary.en})`, es: `${label.es} (${secondary.es})` }
    }
    return label
  }
  if (mix.tier === "boost") {
    return localized(mix.direction === "down" ? TRANSITION_COPY.tierDrop : TRANSITION_COPY.tierBoost)
  }
  return localized(TRANSITION_COPY.tierUnknown)
}

function round1(value: number): number {
  return Math.round(value * 10) / 10
}

/**
 * Runs the example set through the engines. Deterministic: the same rows give
 * the same facts, byte for byte, which is what lets a test hold the committed
 * copies to it.
 */
export function computeSocialFacts(): SocialFacts {
  const tracks = EXAMPLE_SET_TRACKS
  const genre = EXAMPLE_SET_GENRE
  const context = EXAMPLE_SET_CONTEXT

  const energies = resolveTrackEnergies(
    tracks.map((track, index) => ({
      position: index + 1,
      bpm: track.bpm,
      energy_score: track.energy,
      genre: null,
      musical_key: track.key,
      perceived_db: null,
    })),
    context,
    genre
  )

  const analysis = analyzePlaylist({
    curve: energies.map((entry) => entry.score),
    genre,
    context,
    trackMeta: energies.map((entry) => ({ source: entry.source, bpm: entry.bpm })),
    durationsSeconds: tracks.map((track) => track.durationSeconds),
    slot: null,
  })

  const recsEn = buildRecommendations(analysis, "en")
  const recsEs = buildRecommendations(analysis, "es")

  const issues: SocialIssue[] = analysis.issues.map((issue, index) => ({
    type: issue.type,
    severity: issue.severity,
    trackPositions: [...issue.trackPositions],
    delta: issue.delta ?? null,
    penaltyApplied: issue.penaltyApplied,
    title: { en: recsEn[index].title, es: recsEs[index].title },
    body: { en: recsEn[index].body, es: recsEs[index].body },
    action: { en: recsEn[index].action, es: recsEs[index].action },
  }))

  const rated = rateTransitions(
    energies.map((entry, index) => ({
      id: String(index + 1),
      position: index + 1,
      artist: tracks[index].artist,
      name: tracks[index].name,
      camelot: entry.camelot,
      energy: entry.score,
      bpm: tracks[index].bpm,
    })),
    genre
  )

  const transitions: SocialTransition[] = rated.map((mix) => ({
    from: mix.fromPosition,
    to: mix.toPosition,
    fromKey: mix.fromCamelot,
    toKey: mix.toCamelot,
    tier: mix.tier,
    level: mix.level,
    levelName: levelName(mix),
    verdict: mix.verdict,
    energyDelta: mix.delta,
    energyExcess: mix.excess,
    tempoPercent: mix.tempo ? round1(mix.tempo.ratio * 100) : null,
    tempoBeyondMargin: mix.tempo ? mix.tempo.beyondMargin : null,
    betterFitPosition: mix.betterFit?.position ?? null,
  }))

  const reorderEn = suggestReorder(energies, genre, context, analysis.setScore, "en")
  const reorderEs = suggestReorder(energies, genre, context, analysis.setScore, "es")

  return {
    source: {
      exampleSet: "lib/product/example-set.ts",
      script: "scripts/social-curves.mjs",
      engines: [
        "lib/engine/energy-score.ts#resolveTrackEnergies",
        "lib/engine/analysis.ts#analyzePlaylist",
        "lib/engine/recommendations.ts#buildRecommendations",
        "lib/engine/recommendations.ts#suggestReorder (heuristic, not AI)",
        "lib/engine/harmony.ts#assessHarmony",
        "lib/engine/transitions.ts#rateTransitions",
      ],
      note: "Generated, do not edit by hand: run `node scripts/social-curves.mjs`.",
    },
    set: {
      isPlaceholder: EXAMPLE_SET_IS_PLACEHOLDER,
      genre,
      genreLabel: GENRE_LABELS[genre],
      context,
      contextLabel: {
        en: CONTEXT_DISPLAY_NAMES[context].en,
        es: CONTEXT_DISPLAY_NAMES[context].es,
      },
      trackCount: tracks.length,
      minutes: analysis.timing.totalMinutes,
      tracks: tracks.map((track, index) => ({ position: index + 1, ...track })),
    },
    analysis: {
      curve: [...analysis.curve],
      targetCurve: [...analysis.targetCurve],
      setScore: analysis.setScore,
      breakdown: {
        shapeFit: analysis.breakdown.shapeFit,
        dynamicsQuality: analysis.breakdown.dynamicsQuality,
        endingQuality: analysis.breakdown.endingQuality,
        weights: { ...analysis.breakdown.weights },
      },
      contextScores: { ...analysis.contextScores },
      bestFitContext: analysis.bestFitContext,
      energyCoverage: {
        verdict: analysis.coverage.verdict,
        measuredShare: analysis.coverage.measuredShare,
        trackCount: analysis.coverage.trackCount,
      },
      genreTolerance: { ...GENRE_TRANSITION_TOLERANCE_V2[genre] },
      issues,
    },
    harmony: assessHarmony(energies.map((entry) => entry.camelot)),
    transitions,
    reorder:
      reorderEn && reorderEs
        ? {
            suggestedOrder: [...reorderEn.suggestedOrder],
            setScore: reorderEn.suggestedAnalysis.setScore,
            curve: [...reorderEn.suggestedAnalysis.curve],
            targetCurve: [...reorderEn.suggestedAnalysis.targetCurve],
            rationale: { en: reorderEn.rationale, es: reorderEs.rationale },
            harmonyBefore: reorderEn.harmony?.before ?? null,
            harmonyAfter: reorderEn.harmony?.after ?? null,
            issueTypes: reorderEn.suggestedAnalysis.issues.map((issue) => issue.type),
            issues: reorderEn.suggestedAnalysis.issues.map((issue) => ({
              type: issue.type,
              trackPositions: [...issue.trackPositions],
            })),
          }
        : null,
  }
}

// ── SVG ─────────────────────────────────────────────────────────────────────

/** Instagram portrait (4:5). LinkedIn shows the same ratio in the feed. */
export const SVG_WIDTH = 1080
export const SVG_HEIGHT = 1350

/** The top band is left empty for the slide's own text. */
const HEADER_FREE = 300

const FONT_DISPLAY = "'Space Grotesk', 'Manrope', system-ui, sans-serif"
const FONT_UI = "'Manrope', system-ui, sans-serif"
const FONT_DATA = "'Space Mono', ui-monospace, monospace"

const LABELS = {
  yourSet: { en: "Your set, as played", es: "Tu set, como lo tocaste" },
  suggested: { en: "Suggested order (heuristic)", es: "Orden sugerido (heurístico)" },
  original: { en: "Original order", es: "Orden original" },
  target: { en: "Ideal curve", es: "Curva ideal" },
  energy: { en: "energy", es: "energía" },
  track: { en: "track", es: "tema" },
  originalPositions: {
    en: "track numbers are the original positions",
    es: "los números son las posiciones originales",
  },
  footer: {
    en: "EnergyCurve engine · example set",
    es: "Motor de EnergyCurve · set de ejemplo",
  },
  score: { en: "score", es: "puntaje" },
  contextScores: {
    en: "The same curve, read for each slot",
    es: "La misma curva, leída para cada momento",
  },
  transitions: { en: "The 10 mixes, by key", es: "Las 10 mezclas, por tonalidad" },
  tracklist: { en: "The set", es: "El set" },
  minutes: { en: "min", es: "min" },
  best: { en: "best fit", es: "mejor encaje" },
} satisfies Record<string, Localized>

const TIER_COLOR: Record<HarmonicTier, string> = {
  perfect: BRAND.cyan,
  smooth: BRAND.indigo,
  boost: BRAND.violet,
  clash: BRAND.amber,
  unknown: BRAND.textDim,
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

function fmt(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1)
}

/** Decimal comma in Spanish, as the product prints scores. */
function fmtLocale(value: number, locale: SocialLocale): string {
  const text = fmt(value)
  return locale === "es" ? text.replace(".", ",") : text
}

function svgOpen(title: string): string {
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SVG_WIDTH}" height="${SVG_HEIGHT}" viewBox="0 0 ${SVG_WIDTH} ${SVG_HEIGHT}" role="img" aria-label="${escapeXml(title)}">`,
    `<title>${escapeXml(title)}</title>`,
    "<defs>",
    `<linearGradient id="ec-gradient" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${BRAND.violet}"/><stop offset="0.46" stop-color="${BRAND.midGradient}"/><stop offset="1" stop-color="${BRAND.cyan}"/></linearGradient>`,
    "</defs>",
    `<rect width="${SVG_WIDTH}" height="${SVG_HEIGHT}" fill="${BRAND.bg}"/>`,
  ].join("\n")
}

function footer(locale: SocialLocale): string {
  const y = SVG_HEIGHT - 60
  return [
    `<line x1="80" y1="${y - 44}" x2="${SVG_WIDTH - 80}" y2="${y - 44}" stroke="${BRAND.border}" stroke-width="2"/>`,
    `<text x="80" y="${y}" font-family="${FONT_DISPLAY}" font-size="30" font-weight="700" fill="${BRAND.text}">energycurve.app</text>`,
    `<text x="${SVG_WIDTH - 80}" y="${y}" text-anchor="end" font-family="${FONT_UI}" font-size="24" fill="${BRAND.textDim}">${escapeXml(LABELS.footer[locale])}</text>`,
  ].join("\n")
}

function kicker(facts: SocialFacts, locale: SocialLocale, extra?: string): string {
  const parts = [
    facts.set.genreLabel,
    facts.set.contextLabel[locale],
    `${facts.set.trackCount} ${locale === "es" ? "temas" : "tracks"}`,
    `${facts.set.minutes} ${LABELS.minutes[locale]}`,
  ]
  if (extra) {
    parts.push(extra)
  }
  return `<text x="80" y="${HEADER_FREE}" font-family="${FONT_DATA}" font-size="24" letter-spacing="2" fill="${BRAND.textMuted}">${escapeXml(parts.join(" · ").toUpperCase())}</text>`
}

export interface CurveHighlight {
  /** 1-based plot indexes (not track numbers) to ring in amber. */
  points?: number[]
  /** A segment between two consecutive plot indexes, drawn in amber. */
  segment?: [number, number]
  /** Short label printed at the highlight, e.g. "−3". */
  label: string
}

interface CurveChartInput {
  title: string
  series: Array<{ values: number[]; label: string; style: "set" | "target" | "ghost" }>
  /** One label per plot index along the x axis. */
  xLabels: string[]
  xCaption: string
  highlights?: CurveHighlight[]
  /** A big number shown at the top right of the chart, e.g. the score. */
  stat?: { value: string; caption: string }
}

const CHART = { left: 130, right: SVG_WIDTH - 80, top: HEADER_FREE + 230, bottom: 980 }

function xAt(index: number, count: number): number {
  if (count <= 1) {
    return (CHART.left + CHART.right) / 2
  }
  return CHART.left + ((CHART.right - CHART.left) * index) / (count - 1)
}

/**
 * Fixed 0–10 axis. The engine's scale is 1–10 and the post compares curves
 * across slides: cropping the axis per image would turn a one-point step into a
 * cliff on one slide and a ripple on the next (AGENTS.md, "charts must not
 * dramatise").
 */
function yAt(value: number): number {
  return CHART.bottom - ((CHART.bottom - CHART.top) * value) / 10
}

function pathFor(values: number[]): string {
  return values
    .map((value, index) => `${index === 0 ? "M" : "L"}${xAt(index, values.length).toFixed(1)},${yAt(value).toFixed(1)}`)
    .join(" ")
}

function renderCurveChart(input: CurveChartInput, locale: SocialLocale, facts: SocialFacts): string {
  const out: string[] = [svgOpen(input.title), kicker(facts, locale)]

  // Grid and y labels.
  for (let value = 0; value <= 10; value += 2) {
    const y = yAt(value)
    out.push(`<line x1="${CHART.left}" y1="${y}" x2="${CHART.right}" y2="${y}" stroke="${BRAND.border}" stroke-width="2"/>`)
    out.push(`<text x="${CHART.left - 24}" y="${y + 9}" text-anchor="end" font-family="${FONT_DATA}" font-size="26" fill="${BRAND.textDim}">${value}</text>`)
  }
  out.push(`<text x="${CHART.left - 24}" y="${CHART.top - 30}" text-anchor="end" font-family="${FONT_UI}" font-size="22" fill="${BRAND.textDim}">${escapeXml(LABELS.energy[locale])}</text>`)

  const count = input.xLabels.length
  input.xLabels.forEach((label, index) => {
    out.push(`<text x="${xAt(index, count)}" y="${CHART.bottom + 48}" text-anchor="middle" font-family="${FONT_DATA}" font-size="26" fill="${BRAND.textMuted}">${escapeXml(label)}</text>`)
  })
  out.push(`<text x="${(CHART.left + CHART.right) / 2}" y="${CHART.bottom + 92}" text-anchor="middle" font-family="${FONT_UI}" font-size="22" fill="${BRAND.textDim}">${escapeXml(input.xCaption)}</text>`)

  // Flat stretches: a bracket under the points, below the curve.
  const setValues = input.series.find((series) => series.style === "set")?.values ?? []
  for (const highlight of input.highlights ?? []) {
    if (highlight.points && highlight.points.length > 0) {
      const xs = highlight.points.map((point) => xAt(point - 1, count))
      const low = Math.min(...highlight.points.map((point) => setValues[point - 1] ?? 0))
      const y = yAt(low) + 60
      const left = Math.min(...xs)
      const right = Math.max(...xs)
      out.push(`<path d="M${left},${y - 14} L${left},${y} L${right},${y} L${right},${y - 14}" fill="none" stroke="${BRAND.amber}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`)
      out.push(`<text x="${(left + right) / 2}" y="${y + 44}" text-anchor="middle" font-family="${FONT_DATA}" font-size="30" font-weight="700" fill="${BRAND.amber}">${escapeXml(highlight.label)}</text>`)
    }
  }

  for (const series of input.series) {
    const d = pathFor(series.values)
    if (series.style === "target") {
      out.push(`<path d="${d}" fill="none" stroke="${BRAND.textMuted}" stroke-width="4" stroke-dasharray="14 12" stroke-linecap="round" stroke-linejoin="round"/>`)
    } else if (series.style === "ghost") {
      out.push(`<path d="${d}" fill="none" stroke="${BRAND.textDim}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.8"/>`)
    } else {
      out.push(`<path d="${d}" fill="none" stroke="url(#ec-gradient)" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`)
      const peak = Math.max(...series.values)
      series.values.forEach((value, index) => {
        const isPeak = value === peak
        out.push(`<circle cx="${xAt(index, series.values.length).toFixed(1)}" cy="${yAt(value).toFixed(1)}" r="13" fill="${isPeak ? BRAND.magenta : BRAND.bg}" stroke="${isPeak ? BRAND.magenta : BRAND.violet}" stroke-width="5"/>`)
      })
    }
  }

  // Steps the engine flags: the segment redrawn in amber, its size beside it.
  for (const highlight of input.highlights ?? []) {
    if (!highlight.segment) {
      continue
    }
    const [a, b] = highlight.segment
    const x1 = xAt(a - 1, count)
    const x2 = xAt(b - 1, count)
    const y1 = yAt(setValues[a - 1] ?? 0)
    const y2 = yAt(setValues[b - 1] ?? 0)
    out.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${BRAND.amber}" stroke-width="9" stroke-linecap="round"/>`)
    const midX = (x1 + x2) / 2
    const midY = (y1 + y2) / 2
    // Below the line on either side: left of a fall, right of a rise.
    const labelX = midX + (y2 > y1 ? -56 : 56)
    out.push(`<text x="${labelX.toFixed(1)}" y="${(midY + 12).toFixed(1)}" text-anchor="middle" font-family="${FONT_DATA}" font-size="34" font-weight="700" fill="${BRAND.amber}">${escapeXml(highlight.label)}</text>`)
  }

  for (const highlight of input.highlights ?? []) {
    for (const point of [...(highlight.points ?? []), ...(highlight.segment ?? [])]) {
      const value = setValues[point - 1] ?? 0
      out.push(`<circle cx="${xAt(point - 1, count).toFixed(1)}" cy="${yAt(value).toFixed(1)}" r="24" fill="none" stroke="${BRAND.amber}" stroke-width="4"/>`)
    }
  }

  if (input.stat) {
    out.push(`<text x="80" y="${HEADER_FREE + 100}" font-family="${FONT_DISPLAY}" font-size="80" font-weight="700" fill="${BRAND.text}">${escapeXml(input.stat.value)}</text>`)
    out.push(`<text x="80" y="${HEADER_FREE + 140}" font-family="${FONT_UI}" font-size="22" fill="${BRAND.textMuted}">${escapeXml(input.stat.caption)}</text>`)
  }

  // Legend, one series per row. Swatches are rects: a gradient on a
  // horizontal <line> has a zero-height bounding box and renders as nothing.
  input.series.forEach((series, index) => {
    const y = CHART.bottom + 140 + index * 42
    if (series.style === "target") {
      out.push(`<line x1="80" y1="${y - 9}" x2="140" y2="${y - 9}" stroke="${BRAND.textMuted}" stroke-width="4" stroke-dasharray="14 12" stroke-linecap="round"/>`)
    } else {
      const fill = series.style === "set" ? "url(#ec-gradient)" : BRAND.textDim
      const height = series.style === "set" ? 9 : 5
      out.push(`<rect x="80" y="${y - 9 - height / 2}" width="60" height="${height}" rx="${height / 2}" fill="${fill}"/>`)
    }
    out.push(`<text x="156" y="${y}" font-family="${FONT_UI}" font-size="26" fill="${BRAND.text}">${escapeXml(series.label)}</text>`)
  })

  out.push(footer(locale), "</svg>")
  return `${out.join("\n")}\n`
}

function scoreStat(score: number, locale: SocialLocale): { value: string; caption: string } {
  return { value: `${fmtLocale(score, locale)}/10`, caption: LABELS.score[locale] }
}

function targetLabel(facts: SocialFacts, locale: SocialLocale): string {
  return `${LABELS.target[locale]} (${facts.set.contextLabel[locale]})`
}

function positions(count: number): string[] {
  return Array.from({ length: count }, (_, index) => String(index + 1))
}

function issueOf(facts: SocialFacts, type: string): SocialIssue | undefined {
  return facts.analysis.issues.find((issue) => issue.type === type)
}

function signed(value: number): string {
  return value > 0 ? `+${fmt(value)}` : `−${fmt(Math.abs(value))}`
}

function renderSetCurve(facts: SocialFacts, locale: SocialLocale): string {
  return renderCurveChart(
    {
      title: `${LABELS.yourSet[locale]} — ${scoreStat(facts.analysis.setScore, locale).value}`,
      series: [
        { values: facts.analysis.targetCurve, label: targetLabel(facts, locale), style: "target" },
        { values: facts.analysis.curve, label: LABELS.yourSet[locale], style: "set" },
      ],
      xLabels: positions(facts.analysis.curve.length),
      xCaption: LABELS.track[locale],
      stat: scoreStat(facts.analysis.setScore, locale),
    },
    locale,
    facts
  )
}

/**
 * The problems the engine reports, marked on the curve. Only the ones that
 * point at specific tracks and whose wording matches the numbers on the chart:
 * the drop, the spike, the flat zone and the out-of-range track 10.
 */
function renderProblems(facts: SocialFacts, locale: SocialLocale): string {
  const highlights: CurveHighlight[] = []
  const drop = issueOf(facts, "abrupt_drop")
  const spike = issueOf(facts, "abrupt_spike")
  const flat = issueOf(facts, "flat_zone")

  if (drop && drop.trackPositions.length === 2) {
    highlights.push({ segment: [drop.trackPositions[0], drop.trackPositions[1]], label: signed(drop.delta ?? 0) })
  }
  if (spike && spike.trackPositions.length === 2) {
    highlights.push({ segment: [spike.trackPositions[0], spike.trackPositions[1]], label: signed(spike.delta ?? 0) })
  }
  if (flat) {
    highlights.push({
      points: flat.trackPositions,
      label: locale === "es" ? "plano" : "flat",
    })
  }

  return renderCurveChart(
    {
      title: locale === "es" ? "Lo que marca el motor" : "What the engine flags",
      series: [
        { values: facts.analysis.targetCurve, label: targetLabel(facts, locale), style: "target" },
        { values: facts.analysis.curve, label: LABELS.yourSet[locale], style: "set" },
      ],
      xLabels: positions(facts.analysis.curve.length),
      xCaption: LABELS.track[locale],
      highlights,
    },
    locale,
    facts
  )
}

function renderReordered(facts: SocialFacts, locale: SocialLocale): string {
  if (!facts.reorder) {
    throw new Error("The engine suggested no reorder for the example set: drop the reorder slides.")
  }
  return renderCurveChart(
    {
      title: `${LABELS.suggested[locale]} — ${scoreStat(facts.reorder.setScore, locale).value}`,
      series: [
        { values: facts.reorder.targetCurve, label: targetLabel(facts, locale), style: "target" },
        { values: facts.reorder.curve, label: LABELS.suggested[locale], style: "set" },
      ],
      xLabels: facts.reorder.suggestedOrder.map(String),
      xCaption: LABELS.originalPositions[locale],
      stat: scoreStat(facts.reorder.setScore, locale),
    },
    locale,
    facts
  )
}

function renderBeforeAfter(facts: SocialFacts, locale: SocialLocale): string {
  if (!facts.reorder) {
    throw new Error("The engine suggested no reorder for the example set: drop the reorder slides.")
  }
  const before = fmtLocale(facts.analysis.setScore, locale)
  const after = fmtLocale(facts.reorder.setScore, locale)
  return renderCurveChart(
    {
      title: `${LABELS.original[locale]} ${before} → ${LABELS.suggested[locale]} ${after}`,
      series: [
        { values: facts.analysis.targetCurve, label: targetLabel(facts, locale), style: "target" },
        { values: facts.analysis.curve, label: `${LABELS.original[locale]} ${before}`, style: "ghost" },
        { values: facts.reorder.curve, label: `${locale === "es" ? "Sugerido" : "Suggested"} ${after}`, style: "set" },
      ],
      xLabels: positions(facts.analysis.curve.length),
      xCaption: locale === "es" ? "lugar en el set" : "slot in the set",
      stat: { value: `${before} → ${after}`, caption: LABELS.score[locale] },
    },
    locale,
    facts
  )
}

function renderZoom(facts: SocialFacts, locale: SocialLocale): string {
  const drop = issueOf(facts, "abrupt_drop")
  const spike = issueOf(facts, "abrupt_spike")
  if (!drop || !spike) {
    throw new Error("The engine no longer reports both the drop and the spike: rewrite the zoom slide.")
  }
  const first = drop.trackPositions[0]
  const last = spike.trackPositions[1]
  const slice = facts.set.tracks.slice(first - 1, last)
  const title = locale === "es" ? `Temas ${first} a ${last}` : `Tracks ${first} to ${last}`

  const out: string[] = [svgOpen(title), kicker(facts, locale)]
  const colWidth = (SVG_WIDTH - 160) / slice.length
  const barBottom = 1000
  const barTop = HEADER_FREE + 140
  const tolerance = facts.analysis.genreTolerance

  slice.forEach((track, index) => {
    const energy = facts.analysis.curve[track.position - 1]
    const x = 80 + colWidth * index + colWidth / 2
    const height = ((barBottom - barTop) * energy) / 10
    const isPeak = energy === Math.max(...facts.analysis.curve)
    out.push(`<rect x="${x - 90}" y="${barBottom - height}" width="180" height="${height}" rx="18" fill="${isPeak ? BRAND.magenta : BRAND.violet}" fill-opacity="${isPeak ? 0.9 : 0.75}"/>`)
    out.push(`<text x="${x}" y="${barBottom - height - 24}" text-anchor="middle" font-family="${FONT_DISPLAY}" font-size="64" font-weight="700" fill="${BRAND.text}">${fmt(energy)}</text>`)
    out.push(`<text x="${x}" y="${barBottom + 56}" text-anchor="middle" font-family="${FONT_DATA}" font-size="30" fill="${BRAND.text}">#${track.position}</text>`)
    out.push(`<text x="${x}" y="${barBottom + 100}" text-anchor="middle" font-family="${FONT_DATA}" font-size="26" fill="${BRAND.textMuted}">${track.bpm ?? "—"} BPM · ${escapeXml(track.key ?? "—")}</text>`)
  })

  const steps: Array<[SocialIssue, number]> = [
    [drop, 0],
    [spike, 1],
  ]
  for (const [issue, index] of steps) {
    const x = 80 + colWidth * (index + 1)
    out.push(`<text x="${x}" y="${HEADER_FREE + 70}" text-anchor="middle" font-family="${FONT_DATA}" font-size="40" font-weight="700" fill="${BRAND.amber}">${signed(issue.delta ?? 0)}</text>`)
  }

  const toleranceLine =
    locale === "es"
      ? `Tolerancia del motor para ${facts.set.genreLabel}: sube hasta ${fmtLocale(tolerance.rise, locale)}, baja hasta ${fmtLocale(tolerance.drop, locale)} por mezcla`
      : `Engine tolerance for ${facts.set.genreLabel}: up to ${fmt(tolerance.rise)} up, ${fmt(tolerance.drop)} down per mix`
  out.push(`<text x="80" y="${barBottom + 170}" font-family="${FONT_UI}" font-size="26" fill="${BRAND.textMuted}">${escapeXml(toleranceLine)}</text>`)
  out.push(footer(locale), "</svg>")
  return `${out.join("\n")}\n`
}

function renderContextScores(facts: SocialFacts, locale: SocialLocale): string {
  const title = LABELS.contextScores[locale]
  const out: string[] = [svgOpen(title), kicker(facts, locale)]
  const contexts = Object.keys(facts.analysis.contextScores) as PlaylistContext[]
  const left = 360
  const right = SVG_WIDTH - 180
  const rowHeight = 200
  const top = HEADER_FREE + 120

  contexts.forEach((context, index) => {
    const score = facts.analysis.contextScores[context]
    const y = top + rowHeight * index
    const width = ((right - left) * score) / 10
    const isBest = context === facts.analysis.bestFitContext
    out.push(`<text x="80" y="${y + 52}" font-family="${FONT_DISPLAY}" font-size="40" font-weight="700" fill="${BRAND.text}">${escapeXml(CONTEXT_DISPLAY_NAMES[context][locale])}</text>`)
    if (isBest) {
      out.push(`<text x="80" y="${y + 92}" font-family="${FONT_UI}" font-size="22" fill="${BRAND.cyan}">${escapeXml(LABELS.best[locale])}</text>`)
    }
    out.push(`<rect x="${left}" y="${y}" width="${right - left}" height="72" rx="16" fill="${BRAND.surface}"/>`)
    out.push(`<rect x="${left}" y="${y}" width="${width.toFixed(1)}" height="72" rx="16" fill="${isBest ? "url(#ec-gradient)" : BRAND.raised}" stroke="${isBest ? "none" : BRAND.borderStrong}" stroke-width="2"/>`)
    out.push(`<text x="${right + 24}" y="${y + 52}" font-family="${FONT_DATA}" font-size="40" font-weight="700" fill="${BRAND.text}">${fmtLocale(score, locale)}</text>`)
  })

  const note =
    locale === "es"
      ? "Puntaje de 1 a 10: mismo orden, mismos temas, otra curva ideal"
      : "Score from 1 to 10: same order, same tracks, a different ideal curve"
  out.push(`<text x="80" y="${top + rowHeight * contexts.length + 40}" font-family="${FONT_UI}" font-size="26" fill="${BRAND.textMuted}">${escapeXml(note)}</text>`)
  out.push(footer(locale), "</svg>")
  return `${out.join("\n")}\n`
}

function renderTransitions(facts: SocialFacts, locale: SocialLocale): string {
  const title = LABELS.transitions[locale]
  const out: string[] = [svgOpen(title), kicker(facts, locale)]
  const top = HEADER_FREE + 30
  const rowHeight = 72

  facts.transitions.forEach((mix, index) => {
    const y = top + rowHeight * index
    const color = TIER_COLOR[mix.tier]
    out.push(`<rect x="80" y="${y}" width="${SVG_WIDTH - 160}" height="${rowHeight - 12}" rx="14" fill="${BRAND.surface}"/>`)
    out.push(`<rect x="80" y="${y}" width="10" height="${rowHeight - 12}" rx="5" fill="${color}"/>`)
    out.push(`<text x="116" y="${y + 40}" font-family="${FONT_DATA}" font-size="28" fill="${BRAND.text}">${mix.from} → ${mix.to}</text>`)
    out.push(`<text x="300" y="${y + 40}" font-family="${FONT_DATA}" font-size="28" fill="${BRAND.textMuted}">${escapeXml(mix.fromKey ?? "—")} → ${escapeXml(mix.toKey ?? "—")}</text>`)
    out.push(`<text x="${SVG_WIDTH - 104}" y="${y + 40}" text-anchor="end" font-family="${FONT_UI}" font-size="28" font-weight="700" fill="${color}">${escapeXml(mix.levelName[locale])}</text>`)
  })

  const h = facts.harmony
  const summary =
    locale === "es"
      ? `${h.harmonicCount} armónicas · ${h.boostCount} saltos · ${h.clashCount} choques — de ${h.knownTransitions} mezclas`
      : `${h.harmonicCount} harmonic · ${h.boostCount} jumps · ${h.clashCount} clashes — of ${h.knownTransitions} mixes`
  out.push(`<text x="80" y="${top + rowHeight * facts.transitions.length + 40}" font-family="${FONT_DISPLAY}" font-size="32" font-weight="700" fill="${BRAND.text}">${escapeXml(summary)}</text>`)
  out.push(footer(locale), "</svg>")
  return `${out.join("\n")}\n`
}

function renderTracklist(facts: SocialFacts, locale: SocialLocale): string {
  const title = LABELS.tracklist[locale]
  const out: string[] = [svgOpen(title), kicker(facts, locale)]
  const top = HEADER_FREE + 30
  const rowHeight = 66

  const columns = locale === "es" ? "BPM · TONALIDAD · ENERGÍA" : "BPM · KEY · ENERGY"
  out.push(`<text x="${SVG_WIDTH - 80}" y="${top + 40}" text-anchor="end" font-family="${FONT_DATA}" font-size="20" fill="${BRAND.textDim}">${columns}</text>`)
  facts.set.tracks.forEach((track, index) => {
    const y = top + 60 + rowHeight * index
    const name = `${track.artist} — ${track.name}`
    const clipped = name.length > 46 ? `${name.slice(0, 45)}…` : name
    out.push(`<text x="80" y="${y + 24}" font-family="${FONT_DATA}" font-size="24" fill="${BRAND.textDim}">${String(track.position).padStart(2, "0")}</text>`)
    out.push(`<text x="130" y="${y + 24}" font-family="${FONT_UI}" font-size="26" fill="${BRAND.text}">${escapeXml(clipped)}</text>`)
    out.push(`<text x="${SVG_WIDTH - 80}" y="${y + 24}" text-anchor="end" font-family="${FONT_DATA}" font-size="24" fill="${BRAND.textMuted}">${track.bpm ?? "—"} · ${escapeXml(track.key ?? "—")} · ${track.energy ?? "—"}</text>`)
  })
  out.push(footer(locale), "</svg>")
  return `${out.join("\n")}\n`
}

/** Every image the kit uses, by file name (without locale folder). */
export const SOCIAL_IMAGES = {
  "01-tracklist.svg": renderTracklist,
  "02-curva-del-set.svg": renderSetCurve,
  "03-problemas.svg": renderProblems,
  "04-zoom-caida-y-salto.svg": renderZoom,
  "05-puntaje-por-contexto.svg": renderContextScores,
  "06-transiciones.svg": renderTransitions,
  "07-orden-sugerido.svg": renderReordered,
  "08-antes-y-despues.svg": renderBeforeAfter,
} as const satisfies Record<string, (facts: SocialFacts, locale: SocialLocale) => string>

/** `{ "es/02-curva-del-set.svg": "<svg…" , … }`, every locale. */
export function renderSocialImages(facts: SocialFacts): Record<string, string> {
  const files: Record<string, string> = {}
  for (const locale of SOCIAL_LOCALES) {
    for (const [name, render] of Object.entries(SOCIAL_IMAGES)) {
      files[`${locale}/${name}`] = render(facts, locale)
    }
  }
  return files
}

/** The facts as committed: stable key order, two-space indent, trailing newline. */
export function serializeFacts(facts: SocialFacts): string {
  return `${JSON.stringify(facts, null, 2)}\n`
}

/**
 * Reads a dotted path out of the facts ("analysis.setScore",
 * "harmony.clashCount", "reorder.suggestedOrder.0"). Used by the test that
 * holds the doc's number table to the engine.
 */
export function factAt(facts: SocialFacts, path: string): unknown {
  return path.split(".").reduce<unknown>((value, key) => {
    if (value === null || value === undefined) {
      return undefined
    }
    return (value as Record<string, unknown>)[key]
  }, facts)
}
