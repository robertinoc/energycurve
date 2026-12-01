import type { SmartOrderStage } from "@/lib/smart-order/stream"

/**
 * What the waiting screen says and draws while smart ordering runs. Pure, so
 * every stage can be tested without rendering.
 *
 * Measured on 01/12/2026 with real sets (Robertino's Traktor collection, the
 * production configuration): 21 tracks took 7 s with no reasoning at all; 43
 * tracks reasoned for 108 s and finished at 115 s; 80 tracks reasoned for 30 s
 * and finished at 39 s. Two things follow, and the screen is built on them:
 *
 * - The reasoning is most of the wait, and how long it lasts does not follow
 *   set size. So the screen cannot promise a number per size; it says what is
 *   usual and what the ceiling is.
 * - The ids arrive in about a second at the very end, then the model spends a
 *   few more seconds on the explanation. A bar that only moves while ids land
 *   is empty for almost the whole wait — which is what "I can't tell whether
 *   it hung" was about.
 */

export type WaitStage =
  /** Request sent; nothing back from the model yet (about a second). */
  | "sending"
  /** The model opened a reasoning block. */
  | "thinking"
  /** The model started the answer; no id yet. */
  | "writing"
  /** Ids are landing. The only stage with a real fraction. */
  | "placing"
  /** Every id is in; the model is finishing the explanation. */
  | "finishing"

export function waitStage(input: {
  stage: SmartOrderStage | null
  placed: number
  total: number
}): WaitStage {
  if (input.total > 0 && input.placed >= input.total) return "finishing"
  if (input.placed > 0) return "placing"
  if (input.stage === "writing") return "writing"
  if (input.stage === "thinking") return "thinking"
  return "sending"
}

/**
 * Past this, the screen adds a sentence that the wait is normal and says what
 * happens at the deadline. Half a minute: well past the 7 s a short set takes
 * when the model doesn't reason, and still before the measured 39 s of an
 * 80-track set — long enough that it isn't noise, early enough that nobody
 * has started wondering for long.
 */
export const LONG_WAIT_MS = 30_000

/** "0:07", "1:54". Minutes are not padded: the wait never reaches ten. */
export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${minutes}:${String(seconds).padStart(2, "0")}`
}

/**
 * The deadline as words: "2 minutes" / "2 minutos", or seconds when it isn't
 * a whole number of minutes. From the server's own number, so the sentence
 * stays true if the deadline changes.
 */
export function formatLimit(ms: number, locale: "en" | "es"): string {
  const seconds = Math.round(ms / 1000)

  if (seconds % 60 === 0) {
    const minutes = seconds / 60
    if (locale === "es") return minutes === 1 ? "1 minuto" : `${minutes} minutos`
    return minutes === 1 ? "1 minute" : `${minutes} minutes`
  }

  return locale === "es" ? `${seconds} segundos` : `${seconds} seconds`
}

/**
 * An SVG path for the set's ideal curve, in a `width` × `height` box with a
 * little vertical room so the stroke and the peak dot aren't clipped.
 *
 * The curve is the one the model is asked to follow (`targetCurve`), so what
 * the screen draws is literally the job being done, not decoration.
 */
export function curveGeometry(
  values: number[],
  width: number,
  height: number
): { d: string; peak: { x: number; y: number } } | null {
  const points = values.filter((value) => Number.isFinite(value))

  if (points.length < 2) return null

  const min = Math.min(...points)
  const max = Math.max(...points)
  const span = max - min || 1
  const pad = height * 0.18

  const xy = points.map((value, index) => ({
    x: (index / (points.length - 1)) * width,
    y: height - pad - ((value - min) / span) * (height - pad * 2),
  }))

  // Midpoint smoothing: each point is a control point, each midpoint an
  // anchor. Passes near every value without overshooting the box.
  let d = `M ${round(xy[0].x)} ${round(xy[0].y)}`
  for (let index = 1; index < xy.length - 1; index += 1) {
    const mid = {
      x: (xy[index].x + xy[index + 1].x) / 2,
      y: (xy[index].y + xy[index + 1].y) / 2,
    }
    d += ` Q ${round(xy[index].x)} ${round(xy[index].y)} ${round(mid.x)} ${round(mid.y)}`
  }
  const last = xy[xy.length - 1]
  d += ` L ${round(last.x)} ${round(last.y)}`

  const peakIndex = points.indexOf(max)

  return { d, peak: { x: round(xy[peakIndex].x), y: round(xy[peakIndex].y) } }
}

function round(value: number): number {
  return Math.round(value * 10) / 10
}
