"use client"

import { useState } from "react"
import { GripVertical, Sparkles } from "lucide-react"

import { MoveButtons } from "@/components/playlists/move-buttons"

import { AiOrderingWall } from "@/components/plans/ai-ordering-wall"
import { ANALYSIS_UI, formatTemplate } from "@/lib/content/analysis-copy"
import type { SiteLocale } from "@/lib/content/site-copy"
import { ENERGY_SCORE_RANGE } from "@/lib/product/strategy"
import type { UpsellPlan } from "@/lib/product/sales-walls"
import { cn } from "@/lib/utils"

export interface LiveTracklistRow {
  id: string
  artist: string
  name: string
  /** Resolved energy score (0–10) — drives the mini bar + mono number. */
  score: number
  /** 1-based position in the ORIGINAL saved order (amber chip when moved). */
  originalPosition: number
}

export type SmartOrderStatus = "idle" | "thinking" | "done" | "fallback"

interface LiveTracklistProps {
  /** Rows in the CURRENT derived order. */
  rows: LiveTracklistRow[]
  movedCount: number
  /**
   * Moves a track from one position to another. Recorded upstream as an
   * operation on top of the derived order, so it composes with fixes and with
   * "Back to original" instead of replacing them.
   */
  onMove: (fromIndex: number, toIndex: number) => void
  /** How many hand moves are currently in effect. */
  manualMoveCount: number
  onUndoMove: () => void
  /** True when any decision or smart order diverges from the original. */
  dirty: boolean
  smartStatus: SmartOrderStatus
  onSmartOrder: () => void
  onReset: () => void
  /** Export dropdown for the current derived order (rendered next to the
   * smart-order button so the flow ends where the user's eye ends). */
  exportSlot?: React.ReactNode
  /**
   * The monthly AI-ordering allowance, read on the server (F1 audit, A4).
   *
   * `remaining: 0` disables the button and says why, with the way to PRO
   * beside it. `null` on both is an unlimited plan and shows nothing. The
   * limit itself is not decided here — it comes from PLAN_LIMITS and the
   * server refuses on its own — this is only where it becomes visible before
   * the click instead of after it.
   */
  aiQuota?: { remaining: number | null; limit: number | null }
  /**
   * The plan that gives more (wall 2 of step 3.1). With the month spent, the
   * wall under the button names it — PRO for FREE, PRO+ for PRO — instead of
   * a "More on PRO" link that told a PRO account to buy what it had.
   */
  aiUpgrade?: UpsellPlan | null
  locale: SiteLocale
}

/**
 * What the Smart ordering button says, per state.
 *
 * `fallback` has its own label, and it must never share `done`'s. It used to:
 * after a fallback the button read "Reordered with AI" while the banner above
 * it said the AI service was unavailable, so the same screen asserted both. The
 * order on screen came from the local heuristic, and the button is the one
 * place the DJ looks to know what produced it.
 */
export function smartOrderLabel(status: SmartOrderStatus, locale: SiteLocale): string {
  switch (status) {
    case "thinking":
      return ANALYSIS_UI.smartOrderThinking[locale]
    case "done":
      return ANALYSIS_UI.smartOrderDone[locale]
    case "fallback":
      return ANALYSIS_UI.smartOrderFallbackDone[locale]
    case "idle":
      return ANALYSIS_UI.smartOrderCta[locale]
  }
}

/**
 * The line under the tracklist title. It must agree with the button next to it:
 * production showed the button saying "Ordered without AI" (status `fallback`)
 * over a header saying "Original order, no changes" — both true, read as a
 * contradiction. An ordering can land on the order the DJ already had (the
 * heuristic agreeing with the original, or a restored session whose moves were
 * since discarded), so when a run finished and nothing moved, the subtitle says
 * that, instead of denying that anything happened.
 *
 * Exported for tests.
 */
export function tracklistSubtitle(
  movedCount: number,
  total: number,
  smartStatus: SmartOrderStatus,
  locale: SiteLocale
): string {
  if (movedCount > 0) {
    return formatTemplate(ANALYSIS_UI.movedSubtitle[locale], {
      moved: movedCount,
      total,
    })
  }

  if (smartStatus === "done" || smartStatus === "fallback") {
    return ANALYSIS_UI.orderedUnmovedSubtitle[locale]
  }

  return ANALYSIS_UI.unmovedSubtitle[locale]
}

/**
 * Zone 3 of the analysis redesign: the single live tracklist that replaces
 * the two side-by-side 48-row lists. Purely presentational — the order is
 * derived upstream (original order + applied fix operations + smart order),
 * so every change here is exact and reversible.
 */
export function LiveTracklist({
  rows,
  movedCount,
  onMove,
  manualMoveCount,
  onUndoMove,
  dirty,
  smartStatus,
  onSmartOrder,
  onReset,
  exportSlot,
  aiQuota,
  aiUpgrade = null,
  locale,
}: LiveTracklistProps) {
  const quotaSpent = aiQuota?.remaining === 0
  const quotaNote =
    !aiQuota || aiQuota.limit === null || aiQuota.remaining === null
      ? null
      : aiQuota.remaining === 0
        ? aiQuota.limit === 1
          ? ANALYSIS_UI.smartOrderSpent[locale]
          : formatTemplate(ANALYSIS_UI.smartOrderSpentPlural[locale], { limit: aiQuota.limit })
        : aiQuota.remaining === 1
          ? formatTemplate(ANALYSIS_UI.smartOrderLeftOne[locale], { limit: aiQuota.limit })
          : formatTemplate(ANALYSIS_UI.smartOrderLeft[locale], {
              remaining: aiQuota.remaining,
              limit: aiQuota.limit,
            })
  const subtitle = tracklistSubtitle(movedCount, rows.length, smartStatus, locale)

  const smartLabel = smartOrderLabel(smartStatus, locale)

  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null)

  function endDrag() {
    setDragIndex(null)
    setDragOverIndex(null)
  }

  function handleDrop(index: number) {
    if (dragIndex !== null) {
      onMove(dragIndex, index)
    }
    endDrag()
  }

  // Two columns read DOWN each column (positions 1..24 left, 25..48 right),
  // like a printed tracklist — grid-flow-col with an explicit row count.
  const columnRows = Math.ceil(rows.length / 2)

  return (
    <section className="rounded-2xl border border-ec-border bg-ec-surface p-5">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[10.5px] font-bold uppercase tracking-[0.18em] text-ec-text-dim">
            {ANALYSIS_UI.liveOrderEyebrow[locale]}
          </p>
          <p className="mt-1 text-sm text-ec-text-muted">
            {subtitle}
            {manualMoveCount > 0 ? (
              <>
                {" · "}
                <span className="text-ec-amber">
                  {formatTemplate(ANALYSIS_UI.movedByHand[locale], {
                    count: manualMoveCount,
                  })}
                </span>
              </>
            ) : null}
          </p>
          <p className="mt-0.5 text-[11.5px] text-ec-text-dim">
            <span className="pointer-coarse:hidden">{ANALYSIS_UI.dragToReorder[locale]}</span>
            <span className="hidden pointer-coarse:inline">{ANALYSIS_UI.tapToReorder[locale]}</span>
          </p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2.5">
          {exportSlot}
          <button
            type="button"
            onClick={onSmartOrder}
            disabled={smartStatus === "thinking" || quotaSpent}
            aria-describedby={quotaNote ? "smart-order-quota" : undefined}
            className={cn(
              "inline-flex items-center gap-2 rounded-[13px] px-4 py-2.5 text-sm font-semibold text-white transition-transform hover:-translate-y-px disabled:cursor-wait disabled:opacity-70 disabled:hover:translate-y-0",
              "shadow-[0_8px_26px_rgba(106,92,240,0.35)]"
            )}
            style={{
              background:
                "linear-gradient(96deg, #A24DE0 0%, #6A5CF0 46%, #22D3EE 100%)",
            }}
          >
            <Sparkles className="size-4" aria-hidden />
            {smartLabel}
          </button>
          {quotaNote ? (
            <span
              id="smart-order-quota"
              className={cn(
                "text-xs",
                quotaSpent ? "text-ec-amber" : "text-ec-text-dim"
              )}
            >
              {quotaNote}
            </span>
          ) : null}
          {manualMoveCount > 0 ? (
            <button
              type="button"
              onClick={onUndoMove}
              className="rounded-[13px] border border-ec-amber/30 px-4 py-2.5 text-sm text-ec-amber transition-colors hover:bg-ec-amber/[0.08]"
            >
              {ANALYSIS_UI.undoLastMove[locale]}
            </button>
          ) : null}
          {dirty ? (
            <button
              type="button"
              onClick={onReset}
              className="rounded-[13px] border border-white/14 px-4 py-2.5 text-sm text-white/64 transition-colors hover:bg-white/[0.06] hover:text-white"
            >
              {ANALYSIS_UI.backToOriginal[locale]}
            </button>
          ) : null}
        </div>
      </div>

      {/* Wall 2 of step 3.1: right under the button that is off, so the moment
          someone reaches for it is the moment they read what would turn it on. */}
      {quotaSpent && aiUpgrade ? (
        <AiOrderingWall upgrade={aiUpgrade} locale={locale} className="mb-4" />
      ) : null}

      <ol
        className="grid gap-1.5 sm:grid-flow-col sm:grid-cols-2"
        style={{ gridTemplateRows: `repeat(${columnRows}, minmax(0, 1fr))` }}
      >
        {rows.map((row, index) => {
          const position = index + 1
          const moved = row.originalPosition !== position
          const fill = Math.max(
            0,
            Math.min(1, row.score / ENERGY_SCORE_RANGE.max)
          )

          return (
            <li
              key={row.id}
              draggable
              onDragStart={() => setDragIndex(index)}
              onDragOver={(event) => {
                event.preventDefault()
                setDragOverIndex(index)
              }}
              onDrop={(event) => {
                event.preventDefault()
                handleDrop(index)
              }}
              onDragEnd={endDrag}
              className={cn(
                "flex min-w-0 cursor-grab items-center gap-2 rounded-[10px] bg-ec-sunken px-2.5 py-2 active:cursor-grabbing",
                "motion-safe:transition-colors",
                moved && "outline outline-1 -outline-offset-1 outline-ec-amber/20",
                dragOverIndex === index &&
                  dragIndex !== index &&
                  "shadow-[inset_0_2px_0_#A24DE0]"
              )}
            >
              <GripVertical
                aria-hidden
                className="size-3.5 shrink-0 text-ec-text-dim/70 pointer-coarse:hidden"
              />
              <span className="w-6 shrink-0 text-right font-mono text-xs text-ec-text-dim">
                {position}
              </span>
              <span
                className="min-w-0 flex-1 truncate text-[13px] font-semibold text-ec-text"
                title={`${row.artist} — ${row.name}`}
              >
                {row.name}
              </span>
              {moved ? (
                <span className="shrink-0 rounded-md border border-ec-amber/40 bg-ec-amber/[0.08] px-1.5 py-px font-mono text-[10px] font-bold text-ec-amber">
                  {formatTemplate(ANALYSIS_UI.fromChip[locale], {
                    n: row.originalPosition,
                  })}
                </span>
              ) : null}
              <span
                className="h-[5px] w-14 shrink-0 overflow-hidden rounded-full bg-ec-raised max-sm:hidden"
                aria-hidden
              >
                <span
                  className="block h-full rounded-full motion-safe:transition-[width] motion-safe:duration-300"
                  style={{
                    width: `${fill * 100}%`,
                    background:
                      "linear-gradient(90deg, #6A5CF0 0%, #A24DE0 100%)",
                  }}
                />
              </span>
              <span className="w-7 shrink-0 text-right font-mono text-xs text-ec-text-muted">
                {row.score.toFixed(1)}
              </span>
              <MoveButtons index={index} total={rows.length} onMove={onMove} locale={locale} />
            </li>
          )
        })}
      </ol>
    </section>
  )
}
