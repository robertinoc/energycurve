"use client"

import { useMemo, useState, useTransition } from "react"

import { reorderTracksAction } from "@/app/(en)/dashboard/playlists/actions"
import { GenreNote } from "@/components/playlists/genre-note"
import { SetCurve } from "@/components/playlists/set-curve"
import { TrackTable, type TrackEnergyView } from "@/components/playlists/track-table"
import { Button } from "@/components/ui/button"
import { Toast } from "@/components/ui/toast"
import { DASHBOARD_COPY } from "@/lib/content/dashboard-copy"
import type { KeyNotation } from "@/lib/music/camelot"
import type { SiteLocale } from "@/lib/content/site-copy"
import {
  estimatedPointIndices,
  shouldMarkEstimated,
} from "@/lib/charts/estimated-points"
import { formatTemplate } from "@/lib/content/analysis-copy"
import { resolveTrackEnergies } from "@/lib/engine/energy-score"
import { buildTargetCurve } from "@/lib/engine/target-curve"
import {
  type PlaylistContext,
  type SupportedGenre,
  type CurveShape,
} from "@/lib/product/strategy"
import type { Track } from "@/types/domain"

interface PlaylistWorkspaceProps {
  playlistId: string
  genre: SupportedGenre | null
  context: PlaylistContext | null
  /**
   * Declared shape. The live curve overlay has to honour it, otherwise the
   * workspace draws a climbing target while the analysis scores the set against
   * a plateau — the same set shown two contradictory ideals.
   */
  targetShape: CurveShape | null
  tracks: Track[]
  locale: SiteLocale
  /** The key notation this DJ reads, from their profile. */
  keyNotation?: KeyNotation
}

function sameOrder(a: Track[], b: Track[]): boolean {
  return a.length === b.length && a.every((t, i) => t.id === b[i].id)
}

export function PlaylistWorkspace({
  playlistId,
  genre,
  context,
  targetShape,
  tracks,
  locale,
  keyNotation,
}: PlaylistWorkspaceProps) {
  const copy = DASHBOARD_COPY.workspace
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)
  // Working order (drives the curve). `baseline` is the last saved order; the
  // parent re-mounts this component (via a key on the server track signature)
  // whenever the persisted order changes, so both re-seed from fresh props.
  const [order, setOrder] = useState<Track[]>(tracks)
  const [baseline, setBaseline] = useState<Track[]>(tracks)
  const [undoStack, setUndoStack] = useState<Track[][]>([])
  const [toast, setToast] = useState<{ show: boolean; message: string }>({
    show: false,
    message: "",
  })
  const [isSaving, startSaving] = useTransition()

  const dirty = !sameOrder(order, baseline)

  // `order` holds the order only. The values come from the latest props, or an
  // edit that keeps ids and positions would not show until a reload.
  const shown = useMemo(() => {
    const latest = new Map(tracks.map((track) => [track.id, track]))

    return order.map((track) => latest.get(track.id) ?? track)
  }, [order, tracks])

  const energies: TrackEnergyView[] = useMemo(
    () =>
      resolveTrackEnergies(shown, context, genre).map((e) => ({
        score: e.score,
        source: e.source,
      })),
    [shown, context, genre]
  )

  const estimates = useMemo(
    () =>
      resolveTrackEnergies(
        shown.map((track) => ({ ...track, energy_score: null })),
        context,
        genre
      ).map((e) => e.score),
    [shown, context, genre]
  )

  const scores = useMemo(() => energies.map((e) => e.score), [energies])

  // Marked only when some points are real and some aren't: the contrast is what
  // carries the meaning. An all-hollow chart is a uniform texture that reads as
  // decoration, and that case is covered louder on the analysis screen, where the
  // score is withheld outright.
  const estimatedIndices = useMemo(() => {
    const invented = estimatedPointIndices(energies.map((e) => e.source))

    return shouldMarkEstimated(invented.length, energies.length) ? invented : []
  }, [energies])

  const target = useMemo(
    () =>
      genre && context
        ? buildTargetCurve(order.length, context, genre, targetShape)
        : null,
    [genre, context, targetShape, order.length]
  )

  function handleReorder(next: Track[]) {
    setUndoStack((stack) => [...stack, order])
    setOrder(next)
  }

  function handleUndo() {
    setUndoStack((stack) => {
      if (stack.length === 0) {
        return stack
      }
      const prev = stack[stack.length - 1]
      setOrder(prev)
      return stack.slice(0, -1)
    })
  }

  function handleDiscard() {
    setOrder(baseline)
    setUndoStack([])
  }

  function handleSave() {
    startSaving(async () => {
      const result = await reorderTracksAction(
        playlistId,
        order.map((t) => t.id)
      )
      if (result.ok) {
        setBaseline(order)
        setUndoStack([])
        setToast({ show: true, message: copy.orderSaved[locale] })
        window.setTimeout(() => setToast((t) => ({ ...t, show: false })), 1900)
      } else {
        setToast({
          show: true,
          message: result.message ?? copy.orderSaveFailed[locale],
        })
        window.setTimeout(() => setToast((t) => ({ ...t, show: false })), 2600)
      }
    })
  }

  return (
    <div className="flex flex-col gap-4">
      {order.length > 0 ? (
        <div className="rounded-[16px] border border-ec-border bg-[#14101F] p-4">
          <div className="mb-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
            <div>
              <p className="text-[10px] uppercase tracking-[0.22em] text-white/42">
                {copy.curveEyebrow[locale]}
              </p>
              <h2 className="mt-0.5 font-heading text-[15px] font-semibold text-white">
                {copy.curveTitle[locale]}
              </h2>
            </div>
            <div className="flex items-center gap-4 text-[11px] text-white/42">
              <span className="flex items-center gap-1.5">
                <span
                  className="h-1.5 w-4 rounded-full"
                  style={{ background: "linear-gradient(90deg,#4C6EF5,#A24DE0,#F0348A)" }}
                />
                {copy.legendYourSet[locale]}
              </span>
              {target ? (
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-0 w-4 border-t-2 border-dashed border-white/55" />
                  {copy.legendTarget[locale]}
                </span>
              ) : null}
            </div>
          </div>
          <SetCurve
            scores={scores}
            target={target}
            hoveredIndex={hoveredIndex}
            estimatedIndices={estimatedIndices}
          />

          {estimatedIndices.length > 0 ? (
            <p className="px-1 text-xs leading-5 text-white/32">
              {formatTemplate(copy.estimatedPoints[locale], {
                count: estimatedIndices.length,
              })}
            </p>
          ) : null}
        </div>
      ) : null}

      <GenreNote genre={genre} context={context} tracks={shown} locale={locale} />

      {dirty ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-[#A24DE0]/40 bg-[#A24DE0]/[0.08] px-4 py-2.5">
          <span className="flex items-center gap-2 text-[12.5px] font-semibold text-[#e6d3fb]">
            <span className="size-2 rounded-full bg-[#A24DE0]" />
            {copy.previewUnsaved[locale]}
          </span>
          <div className="ml-auto flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={undoStack.length === 0 || isSaving}
              onClick={handleUndo}
              className="text-white/62 hover:text-white"
            >
              {copy.undo[locale]}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isSaving}
              onClick={handleDiscard}
              className="text-white/62 hover:text-white"
            >
              {copy.discard[locale]}
            </Button>
            <Button type="button" size="sm" disabled={isSaving} onClick={handleSave}>
              {isSaving ? copy.saving[locale] : copy.saveOrder[locale]}
            </Button>
          </div>
        </div>
      ) : null}

      {/* Where the «add your energy» link lands. */}
      <div id="energy" className="scroll-mt-4">
        <TrackTable
          playlistId={playlistId}
          tracks={shown}
          energies={energies}
          estimates={estimates}
          onHover={setHoveredIndex}
          onReorder={handleReorder}
          locale={locale}
          keyNotation={keyNotation}
        />
      </div>

      {/* Set stats moved to the page header, next to the genre/context badges
          (V3 feedback) — see PlaylistStatsPills in the detail page. */}
      <Toast show={toast.show} message={toast.message} />
    </div>
  )
}
