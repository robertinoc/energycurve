/**
 * Wire format for smart ordering progress.
 *
 * Smart ordering is one long Anthropic call — everything around it (loading the
 * playlist, reading the quota, building the prompt) takes milliseconds. So the
 * only honest progress signal is how much of the ordered array the model has
 * emitted so far, which is what these events carry.
 *
 * Newline-delimited JSON rather than SSE: there is no reconnect story here (a
 * dropped stream just falls back to the heuristic), and NDJSON needs no
 * framing beyond `split("\n")`.
 */

/**
 * Why the local heuristic was used instead of the model.
 *
 * Carried to the client so the banner can say what actually happened. It used
 * to say "Claude didn't answer in time" for every fallback, including a
 * deployment with no API key configured — an assertion the server had no
 * grounds for, and the reason a real bug report couldn't be acted on.
 */
export type SmartOrderFallbackReason =
  | "not_configured"
  | "not_authorized"
  | "rate_limited"
  | "bad_request"
  | "unfunded"
  | "model_unavailable"
  | "upstream_down"
  | "timeout"
  | "invalid_answer"
  | "truncated"
  | "refusal"
  | "error"

export function isFallbackReason(
  value: unknown
): value is SmartOrderFallbackReason {
  return (
    value === "not_configured" ||
    value === "not_authorized" ||
    value === "rate_limited" ||
    value === "bad_request" ||
    value === "unfunded" ||
    value === "model_unavailable" ||
    value === "upstream_down" ||
    value === "timeout" ||
    value === "invalid_answer" ||
    value === "truncated" ||
    value === "refusal" ||
    value === "error"
  )
}

/**
 * What the model is doing before the first track id lands. Both are read off
 * the Anthropic stream itself (a content block of that kind opened), never
 * guessed from elapsed time:
 *
 * - `thinking`: the model opened a reasoning block. At low effort this is most
 *   of the wait, and it was the part with nothing on screen.
 * - `writing`: the model started the answer. The first ids follow shortly.
 *
 * A model that skips reasoning goes straight to `writing`; the client shows
 * whichever stage arrived last.
 */
export type SmartOrderStage = "thinking" | "writing"

export function isSmartOrderStage(value: unknown): value is SmartOrderStage {
  return value === "thinking" || value === "writing"
}

export type SmartOrderEvent =
  /**
   * Sent once, before the model call, so the client can size the bar.
   * `deadlineMs` is the server's real budget for the model, so the client can
   * say when it will stop waiting instead of hard-coding a number that drifts.
   * `orderId` lets the client name this run when it cancels: the fetch abort
   * does not reliably reach the route on Vercel, so Cancel also POSTs this id
   * to the cancel route, which is what stops a cancelled run from being charged
   * (see the smart-order cancel route and service).
   */
  | { type: "start"; total: number; deadlineMs?: number; orderId?: string }
  /** A real stage change in the model's work. See `SmartOrderStage`. */
  | { type: "stage"; stage: SmartOrderStage }
  /** `placed` track ids have been emitted so far. Monotonic. */
  | { type: "progress"; placed: number; total: number }
  /** Terminal. `source` mirrors the non-streaming response. */
  | {
      type: "done"
      order: string[]
      source: "claude" | "fallback"
      /** Present only when `source` is "fallback". */
      reason?: SmartOrderFallbackReason
    }
  /** Terminal. The client keeps whatever order it already had. */
  | { type: "error" }

export function encodeSmartOrderEvent(event: SmartOrderEvent): string {
  return `${JSON.stringify(event)}\n`
}

/**
 * Pulls whole events out of a growing buffer.
 *
 * Returns the events that were complete plus the unconsumed tail, because a
 * chunk boundary lands mid-line often enough that dropping the remainder would
 * silently lose the `done` event.
 */
export function decodeSmartOrderEvents(buffer: string): {
  events: SmartOrderEvent[]
  rest: string
} {
  const lines = buffer.split("\n")
  // The last element is either "" (buffer ended on a newline) or a partial line.
  const rest = lines.pop() ?? ""
  const events: SmartOrderEvent[] = []

  for (const line of lines) {
    if (!line.trim()) {
      continue
    }

    try {
      events.push(JSON.parse(line) as SmartOrderEvent)
    } catch {
      // A malformed line is not worth failing the whole order over: progress is
      // advisory, and the terminal event is validated by the caller anyway.
    }
  }

  return { events, rest }
}

/** A complete JSON string literal, escapes included. */
const STRING_LITERAL = /"(?:[^"\\]|\\.)*"/g

/**
 * Counts how many track ids the model has finished writing into `order`.
 *
 * Works off the whole accumulated text rather than the latest delta on purpose:
 * an id routinely arrives split across two deltas, and counting per-chunk would
 * both miss those and double-count ids that straddle a boundary.
 *
 * Only complete string literals count, so a half-written id never advances the
 * bar past what the model has actually committed to.
 */
export function countPlacedIds(text: string): number {
  const opening = text.match(/"order"\s*:\s*\[/)

  if (!opening?.index) {
    return 0
  }

  const from = opening.index + opening[0].length
  const closing = text.indexOf("]", from)
  const slice = text.slice(from, closing === -1 ? undefined : closing)

  return slice.match(STRING_LITERAL)?.length ?? 0
}
