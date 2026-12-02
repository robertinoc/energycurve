"use client"

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react"
import { X } from "lucide-react"

import { ANALYSIS_UI, formatTemplate } from "@/lib/content/analysis-copy"
import type { SiteLocale } from "@/lib/content/site-copy"
import type { SmartOrderStage } from "@/lib/smart-order/stream"
import {
  curveGeometry,
  formatElapsed,
  formatLimit,
  LONG_WAIT_MS,
  waitStage,
  type WaitStage,
} from "@/lib/smart-order/wait"

/**
 * The wait for smart ordering, drawn as the set's own ideal curve.
 *
 * Why the curve and not a vúmetro or a Camelot wheel: it is the one picture
 * that is literally the job. The model is asked to make the set follow this
 * curve, the DJ already reads it everywhere else in the product, and it can
 * carry both phases honestly:
 *
 * - While the model reasons (most of the wait, with no measurable fraction), a
 *   pulse of the brand gradient runs along the curve, opening to closing, on a
 *   loop — the signal moving through the set. It never fills, because nothing
 *   is known to be done.
 * - Once ids land, the curve fills from the opening by the real fraction
 *   placed. That is the only stage with a number, and the only one that says
 *   one.
 *
 * Under `prefers-reduced-motion` the pulse is replaced by a still, dimmed
 * gradient stroke; the stage line, the elapsed time and the real fraction
 * carry the state without motion.
 */

/** Drawn at the container's real width, so dashes and dots are true pixels. */
const DEFAULT_WIDTH = 320
const HEIGHT = 64

export function SmartOrderWait({
  locale,
  contextName,
  targetCurve,
  stage,
  placed,
  total,
  startedAt,
  deadlineMs,
  onCancel,
}: {
  locale: SiteLocale
  contextName: string
  targetCurve: number[]
  stage: SmartOrderStage | null
  placed: number
  total: number
  /** `Date.now()` when the request went out. */
  startedAt: number
  /** The server's real budget, from the `start` event. Null until it arrives. */
  deadlineMs: number | null
  onCancel: () => void
}) {
  const gradientId = useId()
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  const elapsed = now - startedAt
  const phase = waitStage({ stage, placed, total })
  const fraction = total > 0 ? Math.min(placed / total, 1) : 0
  const measuring = phase === "placing" || phase === "finishing"
  const limit = deadlineMs ? formatLimit(deadlineMs, locale) : null
  const stageText = stageLine(phase, { locale, contextName, placed, total })

  return (
    <div
      className="flex flex-col gap-3 rounded-xl border border-ec-violet/35 bg-ec-violet/[0.08] px-4 py-3 text-sm text-ec-text/80"
      role="progressbar"
      aria-label={ANALYSIS_UI.smartWaitLabel[locale]}
      aria-valuemin={0}
      aria-valuemax={total || undefined}
      aria-valuenow={measuring ? placed : undefined}
      aria-valuetext={stageText}
      aria-busy="true"
    >
      <WaitCurve
        targetCurve={targetCurve}
        gradientId={gradientId}
        measuring={measuring}
        fraction={fraction}
      />

      <div className="flex flex-col gap-1">
        <div className="flex items-start justify-between gap-3">
          <p aria-live="polite" className="text-ec-text">
            {stageText}
          </p>
          <p className="shrink-0 font-mono text-xs tabular-nums text-ec-text-muted">
            <span className="sr-only">{ANALYSIS_UI.smartWaitElapsed[locale]} </span>
            {formatElapsed(elapsed)}
          </p>
        </div>
        {limit ? (
          <p className="text-xs text-ec-text-muted" aria-live="polite">
            {elapsed >= LONG_WAIT_MS && !measuring
              ? formatTemplate(ANALYSIS_UI.smartWaitLong[locale], { limit })
              : formatTemplate(ANALYSIS_UI.smartWaitExpectation[locale], { limit })}
          </p>
        ) : null}
      </div>

      <button
        type="button"
        onClick={onCancel}
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-ec-border-strong px-3 text-xs font-medium text-ec-text-muted transition-colors hover:border-ec-text-dim hover:text-ec-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ec-cyan sm:w-auto sm:self-start"
      >
        <X className="size-3.5" aria-hidden="true" />
        {ANALYSIS_UI.smartWaitCancel[locale]}
      </button>
    </div>
  )
}

function stageLine(
  phase: WaitStage,
  {
    locale,
    contextName,
    placed,
    total,
  }: { locale: SiteLocale; contextName: string; placed: number; total: number }
): string {
  switch (phase) {
    case "sending":
      return ANALYSIS_UI.smartWaitSending[locale]
    case "thinking":
      return formatTemplate(ANALYSIS_UI.smartWaitThinking[locale], {
        context: contextName,
      })
    case "writing":
      return ANALYSIS_UI.smartWaitWriting[locale]
    case "placing":
      return formatTemplate(ANALYSIS_UI.smartPlacingBanner[locale], {
        placed: String(placed),
        total: String(total),
      })
    case "finishing":
      return formatTemplate(ANALYSIS_UI.smartWaitFinishing[locale], {
        total: String(total),
      })
  }
}

function WaitCurve({
  targetCurve,
  gradientId,
  measuring,
  fraction,
}: {
  targetCurve: number[]
  gradientId: string
  measuring: boolean
  fraction: number
}) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(DEFAULT_WIDTH)

  // A stretched viewBox would measure the pulse's dash in screen pixels and
  // split it into several; drawing at the real width keeps it one pulse.
  useEffect(() => {
    const box = boxRef.current
    if (!box || typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(([entry]) => {
      const next = Math.round(entry.contentRect.width)
      if (next > 0) setWidth(next)
    })
    observer.observe(box)
    return () => observer.disconnect()
  }, [])

  const geometry = curveGeometry(targetCurve, width, HEIGHT)
  const d = geometry?.d ?? ""
  const fillRef = useRef<SVGPathElement>(null)
  const headRef = useRef<SVGPathElement>(null)

  // The dot at the front of the fill, measured on the real path so it sits on
  // the curve whatever its shape. Written straight to the DOM: it follows the
  // SVG's own geometry, which React doesn't know.
  useLayoutEffect(() => {
    const path = fillRef.current
    const head = headRef.current
    if (!path || !head || typeof path.getTotalLength !== "function") return
    const point = path.getPointAtLength(path.getTotalLength() * fraction)
    head.setAttribute("d", `M ${point.x} ${point.y} h 0`)
  }, [measuring, fraction, d])

  if (!geometry) return null
  const peak = geometry.peak

  return (
    <div ref={boxRef} className="w-full">
    <svg
      viewBox={`0 -4 ${width} ${HEIGHT + 8}`}
      width="100%"
      height={HEIGHT + 8}
      className="block overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0%" stopColor="var(--ec-violet)" />
          <stop offset="46%" stopColor="var(--ec-indigo)" />
          <stop offset="100%" stopColor="var(--ec-cyan)" />
        </linearGradient>
      </defs>

      {/* The whole curve, quiet: where the set is going. */}
      <path
        d={d}
        fill="none"
        stroke="var(--ec-border-strong)"
        strokeWidth={2}
        strokeLinecap="round"
      />

      {measuring ? (
        // Real progress: filled from the opening by the fraction placed.
        <path
          ref={fillRef}
          d={d}
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth={3}
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray="100 100"
          strokeDashoffset={100 - fraction * 100}
          className="ec-curve-glow ec-wait-fill"
        />
      ) : (
        // No fraction to show: a pulse runs along the set while the AI works.
        <path
          d={d}
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth={3}
          strokeLinecap="round"
          pathLength={100}
          className="ec-curve-glow ec-wait-scan"
        />
      )}

      {/* The curve's peak: the one place the brand allows magenta. */}
      <Dot x={peak.x} y={peak.y} color="var(--ec-magenta)" size={6} />

      {measuring ? (
        <path
          ref={headRef}
          d="M 0 0 h 0"
          stroke="var(--ec-cyan)"
          strokeWidth={8}
          strokeLinecap="round"
        />
      ) : null}
    </svg>
    </div>
  )
}

function Dot({ x, y, color, size }: { x: number; y: number; color: string; size: number }) {
  return (
    <path
      d={`M ${x} ${y} h 0`}
      stroke={color}
      strokeWidth={size}
      strokeLinecap="round"
    />
  )
}
