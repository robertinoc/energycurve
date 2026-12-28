"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { CircleCheck, History, Sparkles } from "lucide-react"

import { reorderTracksAction } from "@/app/(en)/dashboard/playlists/actions"
import { PlaylistExportButton } from "@/components/playlists/playlist-export-button"
import type { ExportPlaylist } from "@/lib/playlists/export"
import {
  isSourcePayloadFormat,
  type SourceHeader,
} from "@/lib/playlists/source-entry"
import { FixMapCurve, type FixMarkerDatum } from "@/components/analysis/fix-map-curve"
import { FixPanel, type FixStatus } from "@/components/analysis/fix-panel"
import {
  LiveTracklist,
  type LiveTracklistRow,
  type SmartOrderStatus,
} from "@/components/analysis/live-tracklist"
import { ScoreHeader } from "@/components/analysis/score-header"
import { SmartOrderWait } from "@/components/analysis/smart-order-wait"
import {
  ANALYSIS_UI,
  CONTEXT_DISPLAY_NAMES,
  FIX_COPY,
  shownDelta,
  fixActionTemplate,
  formatTemplate,
} from "@/lib/content/analysis-copy"
import type { SiteLocale } from "@/lib/content/site-copy"
import {
  decodeSmartOrderEvents,
  isFallbackReason,
  isSmartOrderStage,
  type SmartOrderStage,
  type SmartOrderFallbackReason,
} from "@/lib/smart-order/stream"
import {
  orderSpentQuota,
  quotaAfterOrder,
} from "@/lib/smart-order/quota-countdown"
import {
  scoreIsMeaningful,
  type EnergyCoverage,
} from "@/lib/engine/energy-coverage"
import {
  residencyInSuggestedOrder,
  type ResidencyRepeat,
} from "@/lib/playlists/residency"
import {
  deriveOrder,
  fixesForOrder,
  fixIdForIssue,
  type AnalysisOptions,
  type FixOperation,
  type SetFix,
} from "@/lib/engine/fixes"
import { deriveScreenState } from "@/lib/engine/screen-state"
import { buildRecommendations } from "@/lib/engine/recommendations"
import type {
  PlaylistContext,
  SupportedGenre,
} from "@/lib/product/strategy"
import type { ResolvedTrackEnergy } from "@/types/analysis"
import { AiOrderingWall } from "@/components/plans/ai-ordering-wall"
import { ScoreGainStrip } from "@/components/plans/score-gain-strip"
import type { UpsellPlan } from "@/lib/product/sales-walls"

/**
 * The smart-order stream broke mid-flight: it ended without a terminal event,
 * or the server sent its `{type:"error"}`. Its own class so the catch can tell
 * "the attempt was cut" apart from "the service answered badly" — they get
 * different banners, because the first one's honest advice is simply "try
 * again", not "the service is unavailable".
 */
class SmartOrderInterruptedError extends Error {
  constructor() {
    super("smart-order stream interrupted")
    this.name = "SmartOrderInterruptedError"
  }
}

/** Per-playlist persistence of the user's decisions (survives reloads). */
function storageKey(playlistId: string) {
  return `energycurve.analysis.fixes.${playlistId}`
}

interface StoredDecisions {
  applied: string[]
  discarded: string[]
  /** Full order set by smart ordering (zone 4), if any. */
  smartOrder?: string[] | null
  smartSource?: "claude" | "fallback" | null
  /** Hand moves, in the order they were made. */
  manualOps?: FixOperation[] | null
}

function readStoredDecisions(
  playlistId: string,
  /**
   * The fix ids that exist for a given base order. A stored AI order has its
   * own fixes (derived from that order), so decisions are checked against
   * those, not against the saved order's.
   */
  validIdsFor: (smartOrder: string[] | null) => ReadonlySet<string>,
  trackIds: ReadonlySet<string>
): {
  applied: Set<string>
  discarded: Set<string>
  smartOrder: string[] | null
  smartSource: "claude" | "fallback" | null
  manualOps: FixOperation[]
} {
  const empty = {
    applied: new Set<string>(),
    discarded: new Set<string>(),
    smartOrder: null,
    smartSource: null,
    manualOps: [],
  }

  try {
    const raw = window.localStorage.getItem(storageKey(playlistId))

    if (!raw) {
      return empty
    }

    const parsed = JSON.parse(raw) as Partial<StoredDecisions>
    let validIds: ReadonlySet<string> = new Set()
    // Fix ids are stable (type + positions), but a re-analysis can change the
    // issue set — drop decisions whose fix no longer exists.
    const keep = (ids: unknown) =>
      new Set(
        (Array.isArray(ids) ? ids : []).filter(
          (id): id is string => typeof id === "string" && validIds.has(id)
        )
      )

    // A stored smart order is only valid if it is EXACTLY the current track
    // set (tracks added/removed since invalidate it).
    const storedOrder = Array.isArray(parsed.smartOrder)
      ? parsed.smartOrder.filter((id): id is string => typeof id === "string")
      : null
    const smartOrder =
      storedOrder &&
      storedOrder.length === trackIds.size &&
      storedOrder.every((id) => trackIds.has(id)) &&
      new Set(storedOrder).size === storedOrder.length
        ? storedOrder
        : null
    validIds = validIdsFor(smartOrder)

    // A move that names a track the set no longer has is dropped rather than
    // applied to whatever now sits at that index — `applyOperation` would
    // no-op on a missing id anyway, but keeping dead operations around would
    // make the "moved by hand" count lie.
    const manualOps = (Array.isArray(parsed.manualOps) ? parsed.manualOps : [])
      .filter(
        (op): op is FixOperation =>
          Boolean(op) &&
          typeof op === "object" &&
          typeof (op as FixOperation).trackId === "string" &&
          typeof (op as FixOperation).toIndex === "number" &&
          trackIds.has((op as FixOperation).trackId)
      )

    return {
      applied: keep(parsed.applied),
      discarded: keep(parsed.discarded),
      smartOrder,
      smartSource:
        smartOrder && (parsed.smartSource === "claude" || parsed.smartSource === "fallback")
          ? parsed.smartSource
          : null,
      manualOps,
    }
  } catch {
    return empty
  }
}

export interface WorkbenchTrack {
  id: string
  artist: string
  name: string
  /** Rich fields carried through so the CURRENT derived order is exportable
   * from this screen (same mapping the detail page uses). */
  bpm: number | null
  energyScore: number | null
  sourceUri: string | null
  musicalKey: string | null
  /** `tracks.musical_key_source`: a detected key stays out of library exports. */
  musicalKeySource?: string | null
  genre: string | null
  comment: string | null
  durationSeconds: number | null
  /** The verbatim library entry, so exporting from this screen preserves the
   * DJ's hotcues and tags exactly as the detail page does. */
  sourcePayload: string | null
  sourcePayloadFormat: string | null
}

/**
 * What to say before the "the automatic order was used" sentence. Keyed by the
 * reason the server actually reported, so the banner stops claiming a timeout
 * for every kind of fallback.
 */
const FALLBACK_REASON_COPY: Record<
  SmartOrderFallbackReason,
  (typeof ANALYSIS_UI)["smartFallbackTimeout"]
> = {
  timeout: ANALYSIS_UI.smartFallbackTimeout,
  not_configured: ANALYSIS_UI.smartFallbackNotConfigured,
  invalid_answer: ANALYSIS_UI.smartFallbackInvalid,
  truncated: ANALYSIS_UI.smartFallbackTruncated,
  not_authorized: ANALYSIS_UI.smartFallbackNotAuthorized,
  rate_limited: ANALYSIS_UI.smartFallbackRateLimited,
  bad_request: ANALYSIS_UI.smartFallbackBadRequest,
  unfunded: ANALYSIS_UI.smartFallbackUnfunded,
  model_unavailable: ANALYSIS_UI.smartFallbackModelUnavailable,
  upstream_down: ANALYSIS_UI.smartFallbackUpstreamDown,
  refusal: ANALYSIS_UI.smartFallbackRefusal,
  error: ANALYSIS_UI.smartFallbackError,
}

/** Localized, already-interpolated copy per fix id (from the engine's
 * recommendations) — the fallback when FIX_COPY has no short template. */
export interface FixRecommendationCopy {
  id: string
  title: string
  action: string
  body: string
}

export interface AnalysisWorkbenchProps {
  playlistId: string
  playlistName: string
  importSource: string | null
  /** The source file's header, preserved for a faithful native re-export. */
  sourceHeader?: SourceHeader | null
  /**
   * Tracks already played recently at this venue, keyed by ORIGINAL position.
   *
   * Empty for everyone who isn't a resident with history here — which is most sets,
   * so nothing below may assume it has entries.
   */
  residencyRepeats?: readonly ResidencyRepeat[]
  /** See LiveTracklist. Read on the server; undefined means unlimited. */
  aiQuota?: { remaining: number | null; limit: number | null }
  /**
   * The plan that gives more AI orderings (wall 2 of step 3.1), or null when
   * none does. Decided on the server from PLAN_LIMITS.
   */
  aiUpgrade?: UpsellPlan | null
  /**
   * This analysis raised the score because the set changed (wall 3 of step
   * 3.1). The strip renders only when `wall` is true: the account can't read
   * its version history yet.
   */
  scoreGain?: { from: number; to: number; wall: boolean } | null
  /**
   * Where the curve's energy values came from. Optional so the component still
   * renders for a caller that doesn't have it; absent means no caveat is shown.
   */
  coverage?: EnergyCoverage
  /** Tracks in the ORIGINAL saved order. */
  tracks: WorkbenchTrack[]
  /** Energies resolved for the original order (index-aligned). */
  energies: ResolvedTrackEnergy[]
  /** Fixes the server derived for the SAVED order. */
  fixes: SetFix[]
  recommendations: FixRecommendationCopy[]
  /**
   * What else the server scored against (shape, template, slot, lengths).
   * The screen re-analyzes other orders with the same inputs, so its live
   * score and fixes match the server's. Optional: absent is the default target.
   */
  analysisOptions?: AnalysisOptions
  genre: SupportedGenre
  context: PlaylistContext
  /** Score the engine computed for the original order. */
  baseScore: number
  /** Ideal curve, index-aligned to the set length. */
  targetCurve: number[]
  locale: SiteLocale
  /** Page-level block shown right under the curve. */
  belowCurve?: React.ReactNode
}

/**
 * Client container of the redesigned analysis screen. Owns the ONLY piece of
 * view state — `{applied, discarded}` fix-id sets + the selected fix — and
 * derives everything else: the current order (deriveOrder), the recalculated
 * score (same engine as the base score) and the reachable potential.
 */
export function AnalysisWorkbench({
  playlistId,
  playlistName,
  importSource,
  sourceHeader,
  tracks,
  energies,
  fixes: savedFixes,
  recommendations,
  analysisOptions,
  genre,
  context,
  baseScore,
  targetCurve,
  residencyRepeats = [],
  aiQuota,
  aiUpgrade = null,
  scoreGain = null,
  coverage,
  locale,
  belowCurve = null,
}: AnalysisWorkbenchProps) {
  const originalIds = useMemo(() => tracks.map((track) => track.id), [tracks])

  // Asked once, used by the header and the smart-order banner, so the two can't
  // disagree about whether this set's score means anything.
  const scorable = !coverage || scoreIsMeaningful(coverage)
  const tracksById = useMemo(
    () => new Map(tracks.map((track) => [track.id, track])),
    [tracks]
  )
  const energiesById = useMemo(
    () => new Map(originalIds.map((id, index) => [id, energies[index]])),
    [originalIds, energies]
  )
  const [applied, setApplied] = useState<Set<string>>(new Set())
  const [discarded, setDiscarded] = useState<Set<string>>(new Set())
  const [smartOrder, setSmartOrder] = useState<string[] | null>(null)
  // The month's AI-ordering allowance, kept live between reloads. The prop is
  // the value at page load; a charged ordering spends one, which the counter
  // used to miss until a reload (A2). Synced back whenever the server value
  // changes (a navigation re-reads it).
  const [liveQuota, setLiveQuota] = useState(aiQuota)
  useEffect(() => {
    setLiveQuota(aiQuota)
  }, [aiQuota?.remaining, aiQuota?.limit])

  /**
   * Hand moves, newest last.
   *
   * A fourth layer on top of the derivation rather than a replacement for it:
   * fixes still apply underneath, so applying or undoing one after a drag
   * keeps both. Expressed as `FixOperation` so a move a DJ makes and a move a
   * fix makes are the same kind of thing — see `applyOperations`.
   */
  const [manualOps, setManualOps] = useState<FixOperation[]>([])
  const [smartReason, setSmartReason] =
    useState<SmartOrderFallbackReason | null>(null)
  const [smartSource, setSmartSource] = useState<"claude" | "fallback" | null>(
    null
  )
  const [smartStatus, setSmartStatus] = useState<SmartOrderStatus>("idle")
  /**
   * "interrupted" is the stream dying mid-flight — cut without a terminal
   * event, or the server's own `{type:"error"}`. It gets its own sentence
   * because "unavailable, try again in a minute" was the wrong advice for it:
   * nothing was unavailable, the attempt itself broke, and the DJ's order is
   * untouched either way.
   */
  const [smartError, setSmartError] = useState<
    false | "generic" | "interrupted"
  >(false)
  // The server refused for the month's allowance (402), as opposed to failed.
  const [smartQuotaHit, setSmartQuotaHit] = useState(false)
  // How much of the order Claude has actually committed to. Null until the
  // first id lands, because "0 of 40" for several seconds reads as stuck.
  const [smartProgress, setSmartProgress] = useState<{
    placed: number
    total: number
  } | null>(null)
  // The waiting screen: the model's last real stage, when the request went out,
  // and the server's deadline (from the `start` event).
  const [smartStage, setSmartStage] = useState<SmartOrderStage | null>(null)
  const [smartStartedAt, setSmartStartedAt] = useState<number | null>(null)
  const [smartDeadlineMs, setSmartDeadlineMs] = useState<number | null>(null)
  // The DJ pressed Cancel: said once, in place of an error.
  const [smartCancelled, setSmartCancelled] = useState(false)
  const smartAbortRef = useRef<AbortController | null>(null)
  // The current run's id, from the `start` event. Cancel needs it to tell the
  // server which run to drop — the fetch abort alone doesn't reach the route on
  // Vercel, so a cancelled run would otherwise still be charged.
  const smartOrderIdRef = useRef<string | null>(null)
  const [hydrated, setHydrated] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [saveState, setSaveState] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle")
  const revertIdsRef = useRef<string[] | null>(null)
  const router = useRouter()

  const trackIdSet = useMemo(() => new Set(originalIds), [originalIds])
  const validIdsFor = useCallback(
    (stored: string[] | null) =>
      new Set(
        (stored
          ? fixesForOrder(stored, originalIds, energies, genre, context, analysisOptions)
              .fixes
          : savedFixes
        ).map((fix) => fix.id)
      ),
    [savedFixes, originalIds, energies, genre, context, analysisOptions]
  )

  useEffect(() => {
    const stored = readStoredDecisions(playlistId, validIdsFor, trackIdSet)
    setApplied(stored.applied)
    setDiscarded(stored.discarded)
    setManualOps(stored.manualOps)
    setSmartOrder(stored.smartOrder)
    setSmartSource(stored.smartSource)
    setSmartStatus(
      stored.smartOrder
        ? stored.smartSource === "fallback"
          ? "fallback"
          : "done"
        : "idle"
    )
    setHydrated(true)
  }, [playlistId, validIdsFor, trackIdSet])

  useEffect(() => {
    if (!hydrated) {
      return
    }

    window.localStorage.setItem(
      storageKey(playlistId),
      JSON.stringify({
        applied: [...applied],
        discarded: [...discarded],
        manualOps,
        smartOrder,
        smartSource,
      } satisfies StoredDecisions)
    )
  }, [
    playlistId,
    applied,
    discarded,
    manualOps,
    smartOrder,
    smartSource,
    hydrated,
  ])

  const applyFix = useCallback((fixId: string) => {
    setApplied((current) => new Set(current).add(fixId))
    setDiscarded((current) => {
      const next = new Set(current)
      next.delete(fixId)
      return next
    })
  }, [])

  const undoFix = useCallback((fixId: string) => {
    setApplied((current) => {
      const next = new Set(current)
      next.delete(fixId)
      return next
    })
  }, [])

  /**
   * Applies every fix the DJ hasn't ruled on yet, in one click.
   *
   * Pending only: a fix they left as-is is a decision, and a bulk action that
   * silently overrides it would make "It's fine — leave it" mean nothing. Same
   * sequential derivation as clicking each one, so the result is identical to
   * the trip through the panel it replaces — and just as reversible.
   */
  const applyAllFixes = useCallback((fixIds: string[]) => {
    setApplied((current) => {
      const next = new Set(current)
      for (const id of fixIds) {
        next.add(id)
      }
      return next
    })
  }, [])

  const discardFix = useCallback((fixId: string) => {
    setDiscarded((current) => new Set(current).add(fixId))
    setApplied((current) => {
      const next = new Set(current)
      next.delete(fixId)
      return next
    })
  }, [])

  const reconsiderFix = useCallback((fixId: string) => {
    setDiscarded((current) => {
      const next = new Set(current)
      next.delete(fixId)
      return next
    })
  }, [])

  const resetAll = useCallback(() => {
    setApplied(new Set())
    setDiscarded(new Set())
    setManualOps([])
    setSmartOrder(null)
    setSmartSource(null)
    setSmartStatus("idle")
    setSmartError(false)
  }, [])

  /** "Back to original": restores the order (applied fixes + smart order)
   * without touching discard decisions — those are opinions, not moves. */
  const resetOrder = useCallback(() => {
    setApplied(new Set())
    // Discards belong to the fixes of the order they were made on. Coming
    // back from an AI order, those fixes are gone, and a kept id could match
    // an unrelated fix of the saved order (ids are type + positions).
    setDiscarded(new Set())
    setManualOps([])
    setSmartOrder(null)
    setSmartSource(null)
    setSmartStatus("idle")
    setSmartError(false)
  }, [])

  // Everything below is DERIVED — the tracklist is never mutated in place.
  // Smart ordering (zone 4) swaps the BASE order; fix operations still apply
  // on top of it, so "Back to original" reverts everything exactly.
  // Everything the screen says about the order on it — fixes, score, the
  // destination and the counts — comes from one derivation, so no two parts
  // can describe different orders. See lib/engine/screen-state.ts.
  const screen = useMemo(
    () =>
      deriveScreenState({
        originalIds,
        energies,
        genre,
        context,
        options: analysisOptions,
        savedFixes,
        savedScore: baseScore,
        smartOrder,
        applied,
        discarded,
        manualOps,
      }),
    [
      originalIds,
      energies,
      genre,
      context,
      analysisOptions,
      savedFixes,
      baseScore,
      smartOrder,
      applied,
      discarded,
      manualOps,
    ]
  )
  const { baseIds, fixes, order, currentScore, referenceScore, navigable, decided } =
    screen

  // Panel copy for the fixes on screen: the server's for the saved order, the
  // engine's own (same tables, same locale) for an AI order.
  const recsById = useMemo(() => {
    const copy = screen.liveAnalysis
      ? buildRecommendations(screen.liveAnalysis, locale).map((rec) => ({
          id: fixIdForIssue(rec.issue),
          title: rec.title,
          action: rec.action,
          body: rec.body,
        }))
      : recommendations
    return new Map(copy.map((rec) => [rec.id, rec]))
  }, [screen.liveAnalysis, recommendations, locale])

  /**
   * A hand move on the live tracklist.
   *
   * The case this exists for, in the reporter's words: "las canciones 10 y 17
   * tienen todo idéntico key energy, yo sé que si pongo la 17 en el lugar de
   * la 10, la 9 queda bien con la 17 y la 17 con la 11 hace mezcla
   * apoteósica." Two tracks the engine cannot tell apart and he can, because
   * he knows how they mix. Before this the screen showed him the result and
   * gave him no way to touch it.
   *
   * Consecutive moves of the SAME track collapse into one operation: dragging
   * something three times is one decision about where it goes, and three
   * entries would make undo feel broken.
   */
  const moveTrack = useCallback(
    (fromIndex: number, toIndex: number) => {
      if (fromIndex === toIndex) {
        return
      }

      const trackId = order[fromIndex]

      if (!trackId) {
        return
      }

      setManualOps((current) => {
        const last = current[current.length - 1]

        return last?.trackId === trackId
          ? [...current.slice(0, -1), { trackId, toIndex }]
          : [...current, { trackId, toIndex }]
      })
    },
    [order]
  )

  const undoLastMove = useCallback(() => {
    setManualOps((current) => current.slice(0, -1))
  }, [])

  const orderedScores = useMemo(
    () => order.map((id) => energiesById.get(id)?.score ?? 0),
    [order, energiesById]
  )

  // ONE count of fixes left, used everywhere on screen: the ones that would
  // still raise the score. Decided ones count toward the total so progress
  // reads "2 of 3 decided".
  const remainingCount = screen.remainingCount
  const decidedCount = screen.decidedCount
  const decidableCount = remainingCount + decidedCount
  const potential = screen.reachable
  const gainedPoints = Math.max(0, currentScore - referenceScore)
  const totalPoints = Math.max(0, (potential ?? currentScore) - referenceScore)

  /**
   * Only ever a pending fix. Holding a decided one here is what kept an applied
   * fix on screen still advertising its own "+0.3 recoverable" — points already
   * banked into the live score, offered a second time.
   */
  const selectedFix =
    navigable.find((fix) => fix.id === selectedId) ??
    // Open on something that raises the score when there is one: landing on
    // an observation made the panel look like it had nothing to apply.
    navigable.find((fix) => fix.operations.length > 0) ??
    navigable[0] ??
    null

  const navigate = useCallback(
    (direction: 1 | -1) => {
      if (navigable.length === 0) {
        return
      }

      const currentIndex = selectedFix
        ? navigable.findIndex((fix) => fix.id === selectedFix.id)
        : -1
      const nextIndex =
        (currentIndex + direction + navigable.length) % navigable.length
      setSelectedId(navigable[nextIndex].id)
    },
    [navigable, selectedFix]
  )

  // Curve markers anchored on the track that causes each issue, located in
  // the CURRENT derived order (markers follow their track when fixes move it).
  const markers: FixMarkerDatum[] = useMemo(
    () =>
      fixes.map((fix) => {
        const anchorId =
          fix.tracks[0]?.id || originalIds[fix.markerPosition - 1] || order[0]
        const index = Math.max(0, order.indexOf(anchorId))

        return { fix, index, applied: applied.has(fix.id) }
      }),
    [fixes, originalIds, order, applied]
  )

  // Zone 3: rows of the live tracklist in the current derived order, each
  // carrying its 1-based ORIGINAL position for the amber "from N" chip.
  const originalPositionById = useMemo(
    () => new Map(originalIds.map((id, index) => [id, index + 1])),
    [originalIds]
  )

  const tracklistRows: LiveTracklistRow[] = useMemo(
    () =>
      order.map((id) => ({
        id,
        artist: tracksById.get(id)?.artist ?? "—",
        name: tracksById.get(id)?.name ?? "—",
        score: energiesById.get(id)?.score ?? 0,
        originalPosition: originalPositionById.get(id) ?? 0,
      })),
    [order, tracksById, energiesById, originalPositionById]
  )

  /**
   * What the current order does with tracks this room heard recently.
   *
   * Recomputed against the live order rather than against the engine's one-shot
   * suggestion, because by the time a DJ is looking at this they have applied,
   * discarded and hand-moved things — a warning about an order they are no longer
   * looking at would be worse than none.
   */
  const residencyInOrder = useMemo(
    () =>
      residencyInSuggestedOrder(
        residencyRepeats,
        order.map((id) => originalPositionById.get(id) ?? 0)
      ),
    [residencyRepeats, order, originalPositionById]
  )

  // Only the promoted ones get a banner. A repeat the order left alone is already
  // reported on the playlist page, and repeating that here would train people to
  // scroll past the one case that is new information.
  const residencyPromoted = useMemo(
    () => residencyInOrder.filter((entry) => entry.promoted),
    [residencyInOrder]
  )

  // The CURRENT derived order (fixes + smart order), exportable as-is —
  // positions renumbered 1..N, same field mapping as the detail page.
  const exportPlaylist: ExportPlaylist = useMemo(
    () => ({
      name: playlistName,
      importSource,
      sourceHeader: sourceHeader ?? null,
      tracks: order
        .map((id) => tracksById.get(id))
        .filter((track): track is WorkbenchTrack => Boolean(track))
        .map((track, index) => ({
          position: index + 1,
          artist: track.artist,
          name: track.name,
          bpm: track.bpm,
          // The resolved energy — the number in the row the DJ is looking at —
          // not the raw imported tag, which is null for any library that never
          // had one. Writing that back was writing nothing.
          energyScore: energiesById.get(track.id)?.score ?? track.energyScore,
          // The raw authored tag, for the CSV's Energy column: an estimate must
          // not round-trip as if it had been read (J.2). See ExportTrack.
          authoredEnergy: track.energyScore,
          sourceUri: track.sourceUri,
          musicalKey: track.musicalKey,
          musicalKeySource: track.musicalKeySource ?? null,
          genre: track.genre,
          comment: track.comment,
          durationSeconds: track.durationSeconds,
          sourcePayload: track.sourcePayload,
          sourcePayloadFormat: isSourcePayloadFormat(track.sourcePayloadFormat)
            ? track.sourcePayloadFormat
            : null,
        })),
    }),
    [order, tracksById, energiesById, playlistName, importSource, sourceHeader]
  )

  const movedCount = tracklistRows.filter(
    (row, index) => row.originalPosition !== index + 1
  ).length

  // Hand moves count: without them, a set reordered only by dragging offered
  // no way back to the saved order — "Back to original" stayed hidden because
  // the flag only knew about fixes and smart ordering.
  const orderDirty =
    applied.size > 0 || smartOrder !== null || manualOps.length > 0

  // Zone 4: smart ordering — server endpoint (Claude) with local heuristic
  // fallback. The result enters the SAME derived state as manual fixes.
  const smartOrderRequest = useCallback(async () => {
    if (smartStatus === "thinking") {
      return
    }

    setSmartError(false)
    setSmartQuotaHit(false)
    setSmartCancelled(false)
    setSmartStatus("thinking")
    setSmartProgress(null)
    setSmartStage(null)
    setSmartDeadlineMs(null)
    setSmartStartedAt(Date.now())

    // Cancel aborts the fetch; the server sees the request go away and stops
    // the model (lib/smart-order/run.ts), so a cancelled attempt is not
    // charged against the monthly allowance.
    const abort = new AbortController()
    smartAbortRef.current = abort
    smartOrderIdRef.current = null

    try {
      const response = await fetch(
        `/api/playlists/${playlistId}/smart-order`,
        { method: "POST", signal: abort.signal }
      )

      // 402 is the allowance, not a failure: the page already says when it is
      // spent, so this is the race — another tab, a stale page — and it gets
      // its own sentence rather than the generic error.
      if (response.status === 402) {
        setSmartQuotaHit(true)
      }

      if (!response.ok || !response.body) {
        throw new Error(`smart-order ${response.status}`)
      }

      // NDJSON: progress events while Claude writes the order, then one
      // terminal event. See lib/smart-order/stream.ts for the format.
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
      let buffer = ""
      let ids: string[] = []
      let source: "claude" | "fallback" = "claude"
      let reason: SmartOrderFallbackReason | null = null
      let sawTerminal = false
      // A `start` event means the server ran the full pipeline (and charged on
      // the Claude path). A cache hit sends only `done`, so this stays false and
      // the counter below is left alone. See lib/smart-order/quota-countdown.ts.
      let sawStart = false

      for (;;) {
        const { done, value } = await reader.read()

        if (done) {
          break
        }

        buffer += value
        const decoded = decodeSmartOrderEvents(buffer)
        buffer = decoded.rest

        for (const event of decoded.events) {
          if (event.type === "progress") {
            setSmartProgress({ placed: event.placed, total: event.total })
          } else if (event.type === "start") {
            sawStart = true
            if (typeof event.orderId === "string") {
              smartOrderIdRef.current = event.orderId
            }
            setSmartProgress({ placed: 0, total: event.total })
            setSmartDeadlineMs(
              typeof event.deadlineMs === "number" ? event.deadlineMs : null
            )
          } else if (event.type === "stage") {
            if (isSmartOrderStage(event.stage)) {
              setSmartStage(event.stage)
            }
          } else if (event.type === "done") {
            sawTerminal = true
            ids = event.order
            source = event.source
            reason = isFallbackReason(event.reason) ? event.reason : null
          } else {
            // The server's own terminal error: its plumbing broke after the
            // stream opened. The order on screen is untouched.
            throw new SmartOrderInterruptedError()
          }
        }
      }

      if (!sawTerminal) {
        // The stream ended with no terminal event at all — the function was
        // killed mid-flight (the production failure this names), or the
        // connection dropped. Distinct from "the service answered badly":
        // what the DJ needs to hear is that the attempt broke and nothing
        // they had was lost.
        throw new SmartOrderInterruptedError()
      }

      // Same strict validation as the server: exact same id set, no dupes.
      const valid =
        ids.length === originalIds.length &&
        new Set(ids).size === ids.length &&
        ids.every((id) => trackIdSet.has(id))

      if (!valid) {
        throw new Error("smart-order invalid payload")
      }

      setApplied(new Set())
      // The new order has its own fixes; decisions about the old ones don't
      // carry over.
      setDiscarded(new Set())
      // Hand moves were made against the previous order; replaying them
      // against a new one would move tracks the DJ never touched.
      setManualOps([])
      setSmartOrder(ids)
      setSmartSource(source)
      setSmartReason(source === "fallback" ? reason : null)
      setSmartStatus(source === "fallback" ? "fallback" : "done")
      // Spend one from the live counter when the server charged — a fresh Claude
      // order — so the button and "N left this month" are right without a reload.
      if (orderSpentQuota(source, sawStart)) {
        setLiveQuota((quota) => quotaAfterOrder(quota, true))
      }
    } catch (error) {
      setSmartStatus(smartOrder ? (smartSource === "fallback" ? "fallback" : "done") : "idle")
      if (abort.signal.aborted) {
        // The DJ's own Cancel: not an error, and the order on screen is the
        // one they had.
        setSmartCancelled(true)
      } else {
        setSmartError(
          error instanceof SmartOrderInterruptedError ? "interrupted" : "generic"
        )
      }
    } finally {
      if (smartAbortRef.current === abort) {
        smartAbortRef.current = null
        smartOrderIdRef.current = null
      }
      setSmartProgress(null)
      setSmartStage(null)
      setSmartStartedAt(null)
    }
  }, [smartStatus, playlistId, originalIds.length, trackIdSet, smartOrder, smartSource])

  // Tell the server this run was cancelled. The fetch abort below is enough on
  // runtimes that deliver it to the route; on Vercel it often isn't, so we also
  // POST the run id to the cancel route, which is what keeps a cancelled run
  // from spending the monthly allowance. Fire-and-forget, and `keepalive` so it
  // still goes out when the page is navigating away.
  const notifyServerCancel = useCallback(() => {
    const orderId = smartOrderIdRef.current
    if (!orderId) {
      return
    }

    void fetch(`/api/playlists/${playlistId}/smart-order/cancel`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ orderId }),
      keepalive: true,
    }).catch(() => {})
  }, [playlistId])

  const cancelSmartOrder = useCallback(() => {
    smartAbortRef.current?.abort()
    notifyServerCancel()
  }, [notifyServerCancel])

  // Leaving the page mid-wait is a cancel too: nobody is left to receive the
  // order, so the model shouldn't keep working (and billing) for it.
  useEffect(
    () => () => {
      smartAbortRef.current?.abort()
      notifyServerCancel()
    },
    [notifyServerCancel]
  )

  // Final CTA: write the derived order into the real playlist. Reversible —
  // the pre-save order is kept so one click restores it server-side too.
  const saveOrderToPlaylist = useCallback(async () => {
    if (saveState === "saving") {
      return
    }

    setSaveState("saving")

    const result = await reorderTracksAction(playlistId, order)

    if (!result.ok) {
      setSaveState("error")
      return
    }

    revertIdsRef.current = originalIds
    // The saved order IS the playlist order now — local decisions no longer
    // describe a delta, so clear them before the server data refreshes.
    setApplied(new Set())
    setDiscarded(new Set())
    setSmartOrder(null)
    setSmartSource(null)
    setSmartStatus("idle")
    window.localStorage.removeItem(storageKey(playlistId))
    setSaveState("saved")
    router.refresh()
  }, [playlistId, order, originalIds, router, saveState])

  const revertSavedOrder = useCallback(async () => {
    const revertIds = revertIdsRef.current

    if (!revertIds || saveState === "saving") {
      return
    }

    setSaveState("saving")

    const result = await reorderTracksAction(playlistId, revertIds)

    if (!result.ok) {
      setSaveState("error")
      return
    }

    revertIdsRef.current = null
    setSaveState("idle")
    router.refresh()
  }, [playlistId, router, saveState])

  const status: FixStatus = selectedFix
    ? applied.has(selectedFix.id)
      ? "applied"
      : discarded.has(selectedFix.id)
        ? "discarded"
        : "pending"
    : "pending"

  // Before/after windows: the real curve segment around the fix, without vs
  // with this fix applied (on top of everything else currently applied).
  const { beforeWindow, afterWindow } = useMemo(() => {
    if (!selectedFix || selectedFix.operations.length === 0) {
      return { beforeWindow: [], afterWindow: [] }
    }

    const without = new Set(applied)
    without.delete(selectedFix.id)
    const withFix = new Set(without).add(selectedFix.id)

    const beforeOrder = deriveOrder(baseIds, fixes, without)
    const afterOrder = deriveOrder(baseIds, fixes, withFix)
    const anchorId =
      selectedFix.operations[0]?.trackId ?? selectedFix.tracks[0]?.id

    const center = Math.max(0, afterOrder.indexOf(anchorId ?? ""))
    const start = Math.max(0, center - 3)
    const end = Math.min(afterOrder.length, center + 4)

    const scoresOf = (ids: string[]) =>
      ids.slice(start, end).map((id) => energiesById.get(id)?.score ?? 0)

    return {
      beforeWindow: scoresOf(beforeOrder),
      afterWindow: scoresOf(afterOrder),
    }
  }, [selectedFix, applied, baseIds, fixes, energiesById])

  const panelCopy = useMemo(() => {
    if (!selectedFix) {
      return null
    }

    const rec = recsById.get(selectedFix.id)
    const short = FIX_COPY[selectedFix.issueType]
    const trackName = (id: string | undefined) =>
      (id && tracksById.get(id)?.name) || "—"

    if (!short) {
      return {
        title: rec?.title ?? selectedFix.issueType,
        action: rec?.action ?? "",
        why: rec?.body ?? "",
      }
    }

    const bridgeId = selectedFix.operations[0]?.trackId
    const params = {
      bridge: trackName(bridgeId),
      track: trackName(bridgeId),
      from: selectedFix.tracks[0]?.position ?? "",
      to:
        selectedFix.issueType === "early_peak" ||
        selectedFix.issueType === "context_high_peak"
          ? (selectedFix.operations[0]?.toIndex ?? 0) + 1
          : (selectedFix.tracks[1]?.position ?? ""),
      delta: shownDelta(Math.abs(selectedFix.delta ?? 0)),
      count: selectedFix.tracks.length,
    }

    return {
      title: rec?.title ?? selectedFix.issueType,
      action: formatTemplate(
        fixActionTemplate(short, params.count, locale),
        params
      ),
      why: formatTemplate(short.why[locale], params),
    }
  }, [selectedFix, recsById, tracksById, locale])

  const chips = useMemo(() => {
    if (!selectedFix) {
      return []
    }

    return selectedFix.tracks.map((ref) => ({
      position: ref.position,
      name: tracksById.get(ref.id)?.name ?? "—",
    }))
  }, [selectedFix, tracksById])

  // "Fix i of N" counts only fixes that raise the score, the same N the
  // header uses; an observation gets no number (see FixPanel).
  const improvingIndex = selectedFix
    ? screen.improving.findIndex((fix) => fix.id === selectedFix.id)
    : -1

  const contextName = CONTEXT_DISPLAY_NAMES[context]?.[locale] ?? context

  return (
    <div className="space-y-5">
      <ScoreHeader
        currentScore={currentScore}
        potentialScore={potential}
        onApplyAll={() => applyAllFixes(screen.improving.map((fix) => fix.id))}
        pendingCount={remainingCount}
        gainedPoints={gainedPoints}
        totalPoints={totalPoints}
        remainingCount={remainingCount}
        decidableCount={decidableCount}
        decidedCount={decidedCount}
        smartOrdered={smartStatus === "done"}
        coverage={coverage}
        playlistHref={`/dashboard/playlists/${playlistId}`}
        locale={locale}
      />

      {scoreGain?.wall ? (
        <ScoreGainStrip from={scoreGain.from} to={scoreGain.to} locale={locale} />
      ) : null}

      {fixes.length === 0 ? (
        <div className="rounded-2xl border border-ec-border bg-ec-surface p-5">
          <p className="mb-4 flex items-center gap-2 text-sm text-ec-text-muted">
            <CircleCheck className="size-4 shrink-0 text-ec-cyan" />
            {ANALYSIS_UI.noFixesCoach[locale]}
          </p>
          <FixMapCurve
            scores={orderedScores}
            target={targetCurve}
            markers={[]}
            selectedFixId={null}
            onSelect={() => {}}
            onNavigate={() => {}}
            locale={locale}
          />
        </div>
      ) : (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
          <FixMapCurve
            scores={orderedScores}
            target={targetCurve}
            markers={markers}
            selectedFixId={selectedFix?.id ?? null}
            onSelect={setSelectedId}
            onNavigate={navigate}
            locale={locale}
          />
          {!selectedFix ? (
            <div className="flex flex-col gap-2 rounded-2xl border border-ec-cyan/30 bg-ec-cyan/[0.06] p-5">
              <p className="flex items-center gap-2 font-heading text-base font-semibold text-ec-text">
                <CircleCheck className="size-4 shrink-0 text-ec-cyan" />
                {ANALYSIS_UI.allDecidedTitle[locale]}
              </p>
              <p className="text-[13px] leading-6 text-ec-text-muted">
                {ANALYSIS_UI.allDecidedBody[locale]}
              </p>
            </div>
          ) : panelCopy ? (
            <FixPanel
              fix={selectedFix}
              title={panelCopy.title}
              actionText={panelCopy.action}
              whyText={panelCopy.why}
              index={improvingIndex + 1}
              total={screen.improving.length}
              status={status}
              beforeWindow={beforeWindow}
              afterWindow={afterWindow}
              chips={chips}
              onPrev={() => navigate(-1)}
              onNext={() => navigate(1)}
              onApply={() => applyFix(selectedFix.id)}
              onUndo={() => undoFix(selectedFix.id)}
              onDiscard={() => discardFix(selectedFix.id)}
              onReconsider={() => reconsiderFix(selectedFix.id)}
              locale={locale}
            />
          ) : null}
        </div>
      )}

      {belowCurve}

      {decided.length > 0 ? (
        <section className="rounded-2xl border border-ec-border bg-ec-surface p-5">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-ec-text-dim">
            {ANALYSIS_UI.decidedEyebrow[locale]}
          </p>
          <ul className="mt-3 flex flex-col gap-1.5">
            {decided.map((fix) => {
              const wasApplied = applied.has(fix.id)

              return (
                <li
                  key={fix.id}
                  className="flex flex-wrap items-center gap-2 rounded-xl border border-ec-border bg-ec-sunken px-3 py-2"
                >
                  <span
                    className={
                      wasApplied
                        ? "shrink-0 rounded-md border border-ec-cyan/40 bg-ec-cyan/[0.08] px-1.5 py-px font-mono text-[9.5px] font-bold uppercase tracking-[0.12em] text-ec-cyan"
                        : "shrink-0 rounded-md border border-white/14 px-1.5 py-px font-mono text-[9.5px] font-bold uppercase tracking-[0.12em] text-white/50"
                    }
                  >
                    {wasApplied
                      ? ANALYSIS_UI.decidedAppliedTag[locale]
                      : ANALYSIS_UI.decidedDiscardedTag[locale]}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[13px] text-ec-text-muted">
                    {recsById.get(fix.id)?.title ?? fix.issueType}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      wasApplied ? undoFix(fix.id) : reconsiderFix(fix.id)
                    }
                    className="shrink-0 rounded-lg border border-white/14 px-2.5 py-1 text-[12px] text-white/70 transition-colors hover:bg-white/[0.06] hover:text-white"
                  >
                    {wasApplied
                      ? ANALYSIS_UI.decidedUndo[locale]
                      : ANALYSIS_UI.decidedReconsider[locale]}
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ) : null}

      {/* Zone 4 banners: violet while Claude thinks, cyan with the result. */}
      {smartStatus === "thinking" ? (
        <SmartOrderWait
          locale={locale}
          contextName={contextName}
          targetCurve={targetCurve}
          stage={smartStage}
          placed={smartProgress?.placed ?? 0}
          total={smartProgress?.total ?? originalIds.length}
          startedAt={smartStartedAt ?? Date.now()}
          deadlineMs={smartDeadlineMs}
          onCancel={cancelSmartOrder}
        />
      ) : smartError && smartQuotaHit && aiUpgrade ? (
        // The race (another tab, a stale page). The sentence first — someone
        // just pressed the button, and what they need to hear is that nothing
        // they did was lost — then the same wall the tracklist shows once the
        // month is spent.
        <div className="flex flex-col gap-3">
          <div className="rounded-xl border border-ec-amber/35 bg-ec-amber/[0.06] px-4 py-3 text-sm text-white/80">
            {ANALYSIS_UI.smartOrderQuotaError[locale]}
          </div>
          <AiOrderingWall upgrade={aiUpgrade} locale={locale} />
        </div>
      ) : smartError ? (
        <div className="rounded-xl border border-ec-amber/35 bg-ec-amber/[0.06] px-4 py-3 text-sm text-white/80">
          {smartQuotaHit
            ? ANALYSIS_UI.smartOrderQuotaError[locale]
            : smartError === "interrupted"
              ? ANALYSIS_UI.smartOrderInterrupted[locale]
              : ANALYSIS_UI.smartOrderError[locale]}
        </div>
      ) : smartCancelled ? (
        <div
          role="status"
          className="rounded-xl border border-ec-border-strong bg-ec-surface px-4 py-3 text-sm text-ec-text-muted"
        >
          {ANALYSIS_UI.smartOrderCancelled[locale]}
        </div>
      ) : smartStatus === "done" ? (
        <div className="flex items-start gap-3 rounded-xl border border-ec-cyan/35 bg-ec-cyan/[0.06] px-4 py-3 text-sm text-white/80">
          <Sparkles className="mt-0.5 size-4 shrink-0 text-ec-cyan" />
          <div className="flex flex-col gap-1.5">
            <p>
              {/* The flat variant when the score isn't presentable: it says the order
                  was rewritten without quoting a before-and-after, which is the only
                  honest thing to say when both numbers grade a curve we drew. */}
              {scorable && currentScore > baseScore
                ? formatTemplate(ANALYSIS_UI.smartDoneBanner[locale], {
                    from: baseScore.toFixed(1),
                    to: currentScore.toFixed(1),
                    context: contextName,
                  })
                : formatTemplate(ANALYSIS_UI.smartDoneBannerFlat[locale], {
                    context: contextName,
                  })}
            </p>
            {/* What the AI weighed besides the curve, so a score under the
                maximum doesn't read as an order left half done. */}
            <p className="text-[12.5px] leading-5 text-ec-text-dim">
              {ANALYSIS_UI.smartPrioritiesNote[locale]}
            </p>
          </div>
        </div>
      ) : smartStatus === "fallback" ? (
        <div className="rounded-xl border border-ec-cyan/35 bg-ec-cyan/[0.06] px-4 py-3 text-sm text-white/80">
          {smartReason ? (
            <span className="font-medium text-white">
              {FALLBACK_REASON_COPY[smartReason][locale]}{" "}
            </span>
          ) : null}
          {ANALYSIS_UI.smartFallbackBanner[locale]}
        </div>
      ) : null}

      {/* Residency: the one conflict the optimiser can't see. Sits above the
          tracklist because it's about rows the DJ is looking at right now. */}
      {residencyPromoted.length > 0 ? (
        <section className="flex flex-col gap-2 rounded-xl border border-ec-amber/35 bg-ec-amber/[0.06] px-4 py-3 text-sm text-white/80">
          <h2 className="flex items-center gap-2 font-heading text-sm font-bold text-white">
            <History className="size-4 shrink-0 text-ec-amber" />
            {ANALYSIS_UI.residencyPromotedTitle[locale]}
          </h2>
          <ul className="space-y-1">
            {residencyPromoted.map((entry) => (
              <li key={`${entry.position}-${entry.name}`}>
                {formatTemplate(ANALYSIS_UI.residencyPromotedRow[locale], {
                  artist: entry.artist,
                  name: entry.name,
                  to: String(entry.suggestedPosition),
                  from: String(entry.position),
                  when:
                    entry.setsAgo === 1
                      ? ANALYSIS_UI.residencyLastDate[locale]
                      : formatTemplate(ANALYSIS_UI.residencyDatesAgo[locale], {
                          n: String(entry.setsAgo),
                        }),
                })}
              </li>
            ))}
          </ul>
          <p className="text-xs text-white/58">
            {ANALYSIS_UI.residencyPromotedNote[locale]}
          </p>
        </section>
      ) : null}

      {/* Zone 3: the live tracklist — replaces the two 48-row lists. */}
      <LiveTracklist
        rows={tracklistRows}
        onMove={moveTrack}
        manualMoveCount={manualOps.length}
        onUndoMove={undoLastMove}
        movedCount={movedCount}
        dirty={orderDirty}
        smartStatus={smartStatus}
        onSmartOrder={smartOrderRequest}
        aiQuota={liveQuota}
        aiUpgrade={aiUpgrade}
        onReset={resetOrder}
        exportSlot={
          <PlaylistExportButton playlist={exportPlaylist} locale={locale} />
        }
        locale={locale}
      />

      <div className="flex flex-wrap items-center gap-3">
        {movedCount > 0 ? (
          <button
            type="button"
            onClick={saveOrderToPlaylist}
            disabled={saveState === "saving"}
            className="rounded-[13px] border border-ec-cyan/50 bg-ec-cyan/10 px-4 py-2.5 text-sm font-semibold text-ec-cyan transition-colors hover:bg-ec-cyan/20 disabled:cursor-wait disabled:opacity-70"
          >
            {saveState === "saving"
              ? ANALYSIS_UI.savingOrder[locale]
              : ANALYSIS_UI.saveOrderCta[locale]}
          </button>
        ) : null}

        {saveState === "saved" ? (
          <p className="flex flex-wrap items-center gap-3 text-sm text-white/70">
            <CircleCheck className="size-4 shrink-0 text-ec-cyan" />
            {ANALYSIS_UI.savedOrderNote[locale]}
            <button
              type="button"
              onClick={revertSavedOrder}
              className="underline decoration-white/24 underline-offset-4 hover:text-white"
            >
              {ANALYSIS_UI.revertSavedCta[locale]}
            </button>
          </p>
        ) : null}

        {saveState === "error" ? (
          <p className="text-sm text-ec-amber">
            {ANALYSIS_UI.saveOrderError[locale]}
          </p>
        ) : null}

        {applied.size === 0 && discarded.size === 0 && !smartOrder ? null : (
          <button
            type="button"
            onClick={resetAll}
            className="ml-auto text-xs text-white/48 underline decoration-white/24 underline-offset-4 hover:text-white"
          >
            {locale === "es" ? "Reiniciar decisiones" : "Reset decisions"}
          </button>
        )}
      </div>
    </div>
  )
}
