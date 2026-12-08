/**
 * Keeping the "N AI orderings left this month" counter honest between reloads.
 *
 * The count comes from the server at page load. A smart ordering spends one, but
 * only on the server — the workbench used to leave the counter untouched until a
 * reload, so a FREE DJ who had just used their one ordering still read "1 of 1
 * left" and saw the button enabled (SETS / ESPERA review, A2).
 *
 * Decrementing it on the client is only correct if it matches exactly when the
 * server charges, which is: a fresh Claude answer. Not a fallback to the local
 * heuristic (`afterResult` charges on the Claude path only), and not a cache hit
 * (the charge happened once, when that answer was first produced — a cache hit
 * emits a lone `done` with no `start`, which is how we tell the two apart).
 */

export interface AiQuota {
  remaining: number | null
  limit: number | null
}

/**
 * Did this finished ordering spend an allowance? True only for a fresh Claude
 * order: `source` is "claude" AND the stream opened with a `start` event (a
 * cache hit sends only `done`, so `sawStart` is false there).
 */
export function orderSpentQuota(
  source: "claude" | "fallback",
  sawStart: boolean
): boolean {
  return source === "claude" && sawStart
}

/**
 * The counter after an ordering. Unchanged unless one was actually charged and
 * there is a finite allowance left to spend (an unlimited plan has
 * `remaining: null` and shows no counter).
 */
export function quotaAfterOrder(
  quota: AiQuota | undefined,
  spent: boolean
): AiQuota | undefined {
  if (!spent || !quota || typeof quota.remaining !== "number") {
    return quota
  }
  if (quota.remaining <= 0) {
    return quota
  }
  return { ...quota, remaining: quota.remaining - 1 }
}
