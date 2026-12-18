import type { AnswerDiagnosis } from "@/lib/smart-order/answer"
import type { ClaudeCallOutcome } from "@/lib/smart-order/run"

/**
 * One attempt's outcome, plus whether it is worth asking again: only an
 * invalid answer that could not be repaired is. A refusal, a truncated answer,
 * an error or a timeout is not retried: the same request would meet the same
 * wall, and the heuristic is already the answer for those.
 */
export type AttemptOutcome = ClaudeCallOutcome & {
  retryable?: boolean
  diagnosis?: AnswerDiagnosis
}

/**
 * Leave a second call only this much room or more. The slowest AI order in
 * production between 08/12 and 17/12 took 7.9 s; 15 s is about twice that. A
 * retry that starts with less would most likely be cut by the deadline,
 * billed for what it wrote, and end in the heuristic anyway.
 */
export const RETRY_MIN_REMAINING_MS = 15_000

/**
 * At most one retry, inside the same deadline (decision of 17/12/2026, PR 2
 * point 7c). The deadline in `runSmartOrder` races this whole function, so a
 * retry can never make the DJ wait past it; this only decides whether to
 * start one.
 *
 * Cost: a retry is a second full call, with the same input and an answer of
 * about the same length, so an ordering that retries costs about twice one
 * that doesn't. Only orderings whose first answer was unusable retry.
 */
export async function withOneRetry(
  attempt: (attemptNumber: 1 | 2) => Promise<AttemptOutcome>,
  options: {
    deadlineAt: number
    signal: AbortSignal
    now?: () => number
    minRemainingMs?: number
    onRetry?: (diagnosis: AnswerDiagnosis | undefined) => void
  }
): Promise<ClaudeCallOutcome> {
  const now = options.now ?? Date.now
  const first = await attempt(1)

  if (first.ok) {
    return { ok: true, value: { ...first.value, attempts: 1 } }
  }

  const remaining = options.deadlineAt - now()

  if (
    !first.retryable ||
    options.signal.aborted ||
    remaining < (options.minRemainingMs ?? RETRY_MIN_REMAINING_MS)
  ) {
    return {
      ok: false,
      reason: first.reason,
      attempts: 1,
      ...(first.diagnosis ? { diagnosis: first.diagnosis } : {}),
    }
  }

  options.onRetry?.(first.diagnosis)

  const second = await attempt(2)

  if (second.ok) {
    return {
      ok: true,
      value: {
        ...second.value,
        attempts: 2,
        ...(first.diagnosis ? { diagnosis: first.diagnosis } : {}),
      },
    }
  }

  return {
    ok: false,
    reason: second.reason,
    attempts: 2,
    ...(first.diagnosis ? { diagnosis: first.diagnosis } : {}),
  }
}
