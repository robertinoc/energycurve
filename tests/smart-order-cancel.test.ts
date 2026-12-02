import { describe, expect, it, vi } from "vitest"

import { runSmartOrder, type SmartOrderRunDeps } from "@/lib/smart-order/run"
import type { SmartOrderEvent } from "@/lib/smart-order/stream"

/**
 * The DJ's Cancel, and the timing the backstage needs.
 *
 * A cancel must stop the model (an abandoned stream keeps generating, and
 * billing, for up to the whole deadline) and must not charge the monthly
 * allowance: the quota is spent in `afterResult`, so a cancelled run must never
 * reach it. Before this, a DJ who left mid-wait could still be charged when
 * the model finished on its own.
 */

const ORDER = ["a", "b", "c"]
const HEURISTIC = { order: ["c", "b", "a"], rationale: "local", breathers: [] }

function deps(overrides: Partial<SmartOrderRunDeps>): SmartOrderRunDeps {
  return {
    total: 3,
    deadlineMs: 120_000,
    callClaude: async () => ({
      ok: true,
      value: { order: ORDER, rationale: "model", breathers: [] },
    }),
    heuristic: () => HEURISTIC,
    classify: () => "error",
    ...overrides,
  }
}

describe("cancelling a smart ordering", () => {
  it("stops the model and skips quota, record and cache", async () => {
    const cancel = new AbortController()
    let upstream: AbortSignal | null = null
    const afterResult = vi.fn(async () => undefined)
    const onCancel = vi.fn()
    const events: SmartOrderEvent[] = []

    const running = runSmartOrder(
      deps({
        cancelSignal: cancel.signal,
        afterResult,
        onCancel,
        // A model that never answers on its own: only the cancel can end it.
        callClaude: (signal) => {
          upstream = signal
          return new Promise(() => {})
        },
      }),
      (event) => events.push(event)
    )

    cancel.abort()
    await running

    expect(upstream!.aborted).toBe(true)
    expect(afterResult).not.toHaveBeenCalled()
    expect(onCancel).toHaveBeenCalledTimes(1)
    // Nobody is listening: no order goes out after a cancel.
    expect(events.some((e) => e.type === "done" || e.type === "error")).toBe(false)
  })

  it("does not charge an answer that lands after the DJ cancelled", async () => {
    const cancel = new AbortController()
    const afterResult = vi.fn(async () => undefined)

    await runSmartOrder(
      deps({
        cancelSignal: cancel.signal,
        afterResult,
        callClaude: async () => {
          // The model answers in the same tick the DJ presses Cancel.
          cancel.abort()
          return { ok: true, value: { order: ORDER, rationale: "model", breathers: [] } }
        },
      }),
      () => {}
    )

    expect(afterResult).not.toHaveBeenCalled()
  })

  it("never calls the model's result in when the DJ cancelled before it started", async () => {
    const cancel = new AbortController()
    cancel.abort()
    const afterResult = vi.fn(async () => undefined)
    const onCancel = vi.fn()

    await runSmartOrder(
      deps({ cancelSignal: cancel.signal, afterResult, onCancel, callClaude: () => new Promise(() => {}) }),
      () => {}
    )

    expect(afterResult).not.toHaveBeenCalled()
    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it("leaves a run nobody cancelled alone", async () => {
    const cancel = new AbortController()
    const afterResult = vi.fn(async () => undefined)
    const events: SmartOrderEvent[] = []

    await runSmartOrder(deps({ cancelSignal: cancel.signal, afterResult }), (e) =>
      events.push(e)
    )

    expect(afterResult).toHaveBeenCalledTimes(1)
    expect(events.at(-1)).toMatchObject({ type: "done", source: "claude" })
  })
})

describe("what the run reports along the way", () => {
  it("passes the model's real stages through as events", async () => {
    const events: SmartOrderEvent[] = []

    await runSmartOrder(
      deps({
        callClaude: async (_signal, onPlaced, onStage) => {
          onStage("thinking")
          onStage("writing")
          onPlaced(3)
          return { ok: true, value: { order: ORDER, rationale: "m", breathers: [] } }
        },
      }),
      (e) => events.push(e)
    )

    expect(events.map((e) => e.type)).toEqual(["start", "stage", "stage", "progress", "done"])
    expect(events.filter((e) => e.type === "stage")).toEqual([
      { type: "stage", stage: "thinking" },
      { type: "stage", stage: "writing" },
    ])
  })

  it("hands the wait's duration to afterResult, for the run record", async () => {
    let clock = 1_000
    const afterResult = vi.fn(async () => undefined)

    await runSmartOrder(
      deps({
        now: () => clock,
        afterResult,
        callClaude: async () => {
          clock += 39_124
          return { ok: true, value: { order: ORDER, rationale: "m", breathers: [] } }
        },
      }),
      () => {}
    )

    expect(afterResult).toHaveBeenCalledWith(
      expect.objectContaining({ source: "claude" }),
      { durationMs: 39_124 }
    )
  })
})
