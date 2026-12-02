/**
 * Smart ordering runs with the model's thinking turned off (decision of
 * 02/12/2026, pendientes row 38).
 *
 * Measured that day on the real 43-track MINITEL set, `claude-opus-5` at
 * `effort: "low"`: with thinking left at its default the model decides when
 * to reason, and the same input took 8 s once and 93 s the next (82 s of it
 * reasoning, ~6× the cost). With `thinking: { type: "disabled" }` it took
 * 7.9 s and 10.5 s, with a similar score and similar harmony. Two runs per
 * variant: a small sample, to be revisited with production timings
 * (`smart_order_runs.duration_ms`).
 *
 * Not every model accepts `disabled`, and sending it to one that doesn't is a
 * 400 — which this route would turn into "the AI is down" on every request.
 * So it is sent only to models known to accept it at this route's effort
 * (`low`), per the current API docs. `SMART_ORDER_MODEL` can point the route
 * at another model; for one not listed here the request goes out without the
 * field, i.e. with that model's own default — and the run record will show
 * it in the timings.
 */

/** Models that accept `thinking: { type: "disabled" }` at effort `low`. */
export const THINKING_OFF_MODELS: ReadonlySet<string> = new Set([
  "claude-opus-5",
  "claude-opus-4-8",
  "claude-opus-4-7",
  "claude-sonnet-5",
  "claude-haiku-5-5",
])

export function smartOrderThinking(
  model: string
): { thinking: { type: "disabled" } } | Record<string, never> {
  return THINKING_OFF_MODELS.has(model) ? { thinking: { type: "disabled" } } : {}
}
