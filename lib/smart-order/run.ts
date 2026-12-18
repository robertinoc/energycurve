import type { AnswerDiagnosis } from "@/lib/smart-order/answer"
import {
  type SmartOrderEvent,
  type SmartOrderFallbackReason,
  type SmartOrderStage,
} from "@/lib/smart-order/stream"

/**
 * The orchestration of one smart ordering, extracted from the route so its two
 * guarantees are testable without HTTP, Supabase, or the Anthropic SDK:
 *
 * 1. **Exactly one terminal event, always.** The production bug this exists
 *    for: the Claude call had no bound while it streamed, the platform killed
 *    the function at `maxDuration`, and the NDJSON stream ended with no `done`
 *    — the DJ paid for the attempt and received nothing, not even the
 *    heuristic order the route was built to fall back to.
 *
 * 2. **A real deadline over the whole call.** The SDK's `timeout` option only
 *    bounds the time to response *headers* (its timer is cleared in the
 *    `finally` of the fetch itself — see `fetchWithTimeout` in
 *    `@anthropic-ai/sdk/client.mjs`); once a stream is open, nothing bounds
 *    the generation. The deadline here races the whole call, aborts the
 *    upstream request the moment it expires (every second a doomed stream
 *    stays open is billed), and answers with the heuristic.
 *
 * The one exception to (1) is the DJ cancelling: the client is gone, so there
 * is nobody to answer. A cancel aborts the upstream call (it would otherwise
 * keep generating, and billing, for up to the whole deadline), and nothing
 * after it runs — no quota, no run record, no cache. See `cancelSignal`.
 */

export interface SmartOrderResult {
  order: string[]
  rationale: string
  breathers: string[]
  source: "claude" | "fallback"
  /** Why the heuristic was used, when it was. */
  reason?: SmartOrderFallbackReason
  /**
   * Attempts the route made for this order: 1, or 2 when an answer that could
   * not be repaired was retried (17/12/2026). Absent when the deadline or an
   * error cut the attempt before it returned.
   */
  attempts?: number
  /** The AI's order, with a small deterministic slip fixed (`answer.ts`). */
  repaired?: boolean
  /** What was wrong with the first invalid answer, in counts only. */
  diagnosis?: AnswerDiagnosis
}

export type ClaudeCallOutcome =
  | { ok: true; value: Omit<SmartOrderResult, "source" | "reason"> }
  | {
      ok: false
      reason: SmartOrderFallbackReason
      attempts?: number
      diagnosis?: AnswerDiagnosis
    }

export interface SmartOrderRunDeps {
  total: number
  /** Wall-clock budget for the whole Claude call, stream included. */
  deadlineMs: number
  /**
   * Correlates this run with a later cancel. Emitted in the `start` event so
   * the client can name the run when it POSTs the cancel route — the path that
   * stops a cancelled run from being charged when the fetch abort never reaches
   * the server (Vercel). Optional: tests and the non-HTTP callers omit it.
   */
  orderId?: string
  /**
   * The Claude call. Must observe `signal` (passed to the SDK) so an expired
   * deadline stops the upstream generation — but the deadline does NOT depend
   * on it: the race below answers on time even against a promise that never
   * settles.
   */
  callClaude: (
    signal: AbortSignal,
    onPlaced: (placed: number) => void,
    onStage: (stage: SmartOrderStage) => void
  ) => Promise<ClaudeCallOutcome>
  /** The local order used when the model doesn't answer. Must be fast. */
  heuristic: () => Pick<SmartOrderResult, "order" | "rationale" | "breathers">
  classify: (error: unknown) => SmartOrderFallbackReason
  /**
   * Quota, run record, cache, logs — everything that happens after the result
   * is decided and before `done` goes out. A throw in here must never eat the
   * terminal event, so it runs guarded.
   */
  afterResult?: (
    result: SmartOrderResult,
    timing: { durationMs: number }
  ) => Promise<void>
  /**
   * Fires when the DJ cancels (the request was aborted, or the response stream
   * was cancelled by the client going away). Once it fires, the run stops: the
   * upstream call is aborted, and quota, record and cache are skipped.
   */
  cancelSignal?: AbortSignal
  onCancel?: (elapsedMs: number) => void
  /** Injectable for tests. */
  now?: () => number
  onTimeout?: (deadlineMs: number) => void
  onFailure?: (error: unknown, reason: SmartOrderFallbackReason) => void
  /** A bug in our own plumbing (heuristic threw, say) — the one case that
   * answers `{type:"error"}` instead of an order. */
  onUnexpected?: (error: unknown) => void
}

/** The deadline as a value, so the race can tell it apart from any outcome. */
const DEADLINE = Symbol("smart-order-deadline")
/** Same for a cancel. */
const CANCELLED = Symbol("smart-order-cancelled")

/**
 * Runs one smart ordering and emits its events. Settles only after the
 * terminal event (`done` or `error`) has been emitted — the route just wires
 * `emit` to the response stream and closes it afterwards.
 */
export async function runSmartOrder(
  deps: SmartOrderRunDeps,
  emit: (event: SmartOrderEvent) => void
): Promise<void> {
  const now = deps.now ?? Date.now
  const startedAt = now()
  const cancelSignal = deps.cancelSignal

  try {
    emit({
      type: "start",
      total: deps.total,
      deadlineMs: deps.deadlineMs,
      orderId: deps.orderId,
    })

    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    let stopListening: (() => void) | undefined

    const deadline = new Promise<typeof DEADLINE>((resolve) => {
      timer = setTimeout(() => resolve(DEADLINE), deps.deadlineMs)
    })

    const cancelled = new Promise<typeof CANCELLED>((resolve) => {
      if (!cancelSignal) {
        return
      }
      if (cancelSignal.aborted) {
        resolve(CANCELLED)
        return
      }
      const onAbort = () => resolve(CANCELLED)
      cancelSignal.addEventListener("abort", onAbort, { once: true })
      stopListening = () => cancelSignal.removeEventListener("abort", onAbort)
    })

    let result: SmartOrderResult

    try {
      const claudePromise = deps.callClaude(
        controller.signal,
        (placed) => emit({ type: "progress", placed, total: deps.total }),
        (stage) => emit({ type: "stage", stage })
      )
      // A rejection that loses the race (or lands after it) must not become an
      // unhandled rejection: the deadline branch already answered for it.
      claudePromise.catch(() => {})

      const outcome = await Promise.race([claudePromise, deadline, cancelled])

      if (outcome === CANCELLED) {
        // The DJ left. Stop the generation so it stops billing, and end here:
        // nobody is listening for `done`, and an order nobody received must
        // not spend their monthly allowance.
        controller.abort()
        deps.onCancel?.(now() - startedAt)
        return
      }

      if (outcome === DEADLINE) {
        // Stop the upstream generation NOW: an abandoned stream keeps
        // generating — and billing — until it finishes on its own.
        controller.abort()
        deps.onTimeout?.(deps.deadlineMs)
        result = { ...deps.heuristic(), source: "fallback", reason: "timeout" }
      } else if (outcome.ok) {
        result = { ...outcome.value, source: "claude" }
      } else {
        result = {
          ...deps.heuristic(),
          source: "fallback",
          reason: outcome.reason,
          ...(outcome.attempts === undefined ? {} : { attempts: outcome.attempts }),
          ...(outcome.diagnosis ? { diagnosis: outcome.diagnosis } : {}),
        }
      }
    } catch (error) {
      // Only a rejection that beat the deadline lands here: the deadline's own
      // abort can't — resolving the race locks it in before the abort runs, so
      // the aborted call's rejection drains into the no-op catch above. (And if
      // an abort-shaped error ever did arrive, `classify` already reads
      // APIUserAbortError as "timeout".)
      const reason = deps.classify(error)

      deps.onFailure?.(error, reason)

      result = { ...deps.heuristic(), source: "fallback", reason }
    } finally {
      clearTimeout(timer)
      stopListening?.()
    }

    // A cancel that landed while the heuristic ran, or in the same tick the
    // model answered: the order never reaches anyone, so it is not charged.
    if (cancelSignal?.aborted) {
      deps.onCancel?.(now() - startedAt)
      return
    }

    if (deps.afterResult) {
      try {
        await deps.afterResult(result, { durationMs: now() - startedAt })
      } catch (error) {
        // Monitoring and quota writes must not cost the DJ the order that is
        // already in hand.
        deps.onUnexpected?.(error)
      }
    }

    emit({
      type: "done",
      order: result.order,
      source: result.source,
      reason: result.reason,
    })
  } catch (error) {
    // The heuristic itself threw, or something equally unexpected. The stream
    // still ends with a terminal event: the client keeps the order it had and
    // can say the attempt was interrupted instead of hanging on a cut stream.
    deps.onUnexpected?.(error)

    try {
      emit({ type: "error" })
    } catch {
      // The response stream is already gone (client disconnected) — nothing
      // left to answer to.
    }
  }
}
