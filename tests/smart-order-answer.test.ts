import { describe, expect, it, vi } from "vitest"

import {
  diagnoseOrder,
  isRepairable,
  repairLimit,
  repairOrder,
  UNPARSED,
} from "@/lib/smart-order/answer"
import { RETRY_MIN_REMAINING_MS, withOneRetry, type AttemptOutcome } from "@/lib/smart-order/retry"

/**
 * Robertino's decision of 17/12/2026 (PR 2, point 7): say what was wrong with
 * an invalid AI answer, repair a small deterministic slip, and retry once
 * otherwise, inside the same deadline.
 */

const IDS = ["a", "b", "c", "d", "e"]

describe("diagnoseOrder", () => {
  it("is null for an exact permutation", () => {
    expect(diagnoseOrder(["c", "a", "b", "e", "d"], IDS)).toBeNull()
  })

  it("counts missing, unknown and repeated entries", () => {
    expect(diagnoseOrder(["a", "a", "b", undefined, "zzz", "c"], IDS)).toEqual({
      problem: "mismatch",
      missing: 2,
      unknown: 2,
      duplicated: 1,
    })
  })

  it("says 'unparsed' when there is no order at all", () => {
    expect(diagnoseOrder(null, IDS)).toEqual(UNPARSED)
    expect(diagnoseOrder("a,b,c", IDS)).toEqual(UNPARSED)
  })

  it("carries counts only, never an id", () => {
    const diagnosis = diagnoseOrder(["a", "secret-id"], IDS)

    expect(JSON.stringify(diagnosis)).not.toContain("secret-id")
    expect(JSON.stringify(diagnosis)).not.toContain('"a"')
  })
})

describe("the repair threshold", () => {
  it("is 2 tracks or 5 % of the set, whichever is larger", () => {
    expect(repairLimit(5)).toBe(2)
    expect(repairLimit(20)).toBe(2)
    expect(repairLimit(56)).toBe(3)
    expect(repairLimit(80)).toBe(4)
  })

  it("repairs up to the limit, and not past it", () => {
    const mismatch = (missing: number, unknown = 0, duplicated = 0) => ({
      problem: "mismatch" as const,
      missing,
      unknown,
      duplicated,
    })

    expect(isRepairable(mismatch(2), 20)).toBe(true)
    expect(isRepairable(mismatch(3), 20)).toBe(false)
    expect(isRepairable(mismatch(3), 56)).toBe(true)
    expect(isRepairable(mismatch(0, 1, 1), 20)).toBe(true)
    expect(isRepairable(mismatch(0, 2, 1), 20)).toBe(false)
    expect(isRepairable(UNPARSED, 20)).toBe(false)
  })
})

describe("repairOrder", () => {
  const tracks = [
    { id: "a", energy: 3 },
    { id: "b", energy: 5 },
    { id: "c", energy: 7 },
    { id: "d", energy: 9 },
  ]
  const curve = [3, 5, 7, 9]

  it("drops repeats and unknown entries, keeping the first copy's place", () => {
    expect(repairOrder(["d", "b", "d", "zzz", "a", "c"], tracks, curve)).toEqual([
      "d",
      "b",
      "a",
      "c",
    ])
  })

  it("places a missing track where the curve is closest to its energy", () => {
    // "c" (energy 7) is missing; slot 2 of the curve is 7.
    expect(repairOrder(["a", "b", "d"], tracks, curve)).toEqual(["a", "b", "c", "d"])
  })

  it("keeps the AI's relative order for everything it placed", () => {
    const repaired = repairOrder(["d", "a", "b"], tracks, curve)
    const placedByAi = repaired.filter((id) => id !== "c")

    expect(placedByAi).toEqual(["d", "a", "b"])
    expect(new Set(repaired).size).toBe(4)
  })

  it("is deterministic", () => {
    const once = repairOrder(["b", "b", "d"], tracks, curve)

    expect(repairOrder(["b", "b", "d"], tracks, curve)).toEqual(once)
  })
})

describe("withOneRetry", () => {
  const ok: AttemptOutcome = { ok: true, value: { order: ["a"], rationale: "", breathers: [] } }
  const unusable: AttemptOutcome = {
    ok: false,
    reason: "invalid_answer",
    retryable: true,
    diagnosis: UNPARSED,
  }
  const signal = new AbortController().signal
  const plenty = { deadlineAt: 100_000, now: () => 0, signal }

  it("doesn't retry an answer that worked", async () => {
    const attempt = vi.fn(async () => ok)

    expect(await withOneRetry(attempt, plenty)).toMatchObject({
      ok: true,
      value: { attempts: 1 },
    })
    expect(attempt).toHaveBeenCalledTimes(1)
  })

  it("retries an unusable answer once, and keeps the first diagnosis", async () => {
    const attempt = vi.fn().mockResolvedValueOnce(unusable).mockResolvedValueOnce(ok)
    const onRetry = vi.fn()

    expect(await withOneRetry(attempt, { ...plenty, onRetry })).toMatchObject({
      ok: true,
      value: { attempts: 2, diagnosis: UNPARSED },
    })
    expect(attempt).toHaveBeenCalledTimes(2)
    expect(onRetry).toHaveBeenCalledWith(UNPARSED)
  })

  it("never retries twice", async () => {
    const attempt = vi.fn(async () => unusable)

    expect(await withOneRetry(attempt, plenty)).toMatchObject({
      ok: false,
      reason: "invalid_answer",
      attempts: 2,
    })
    expect(attempt).toHaveBeenCalledTimes(2)
  })

  it("doesn't retry a refusal, a truncated answer or an error", async () => {
    for (const reason of ["refusal", "truncated", "upstream_down"] as const) {
      const attempt = vi.fn(async (): Promise<AttemptOutcome> => ({ ok: false, reason }))

      expect(await withOneRetry(attempt, plenty)).toMatchObject({ ok: false, reason, attempts: 1 })
      expect(attempt).toHaveBeenCalledTimes(1)
    }
  })

  it("doesn't start a retry without enough of the deadline left", async () => {
    const attempt = vi.fn(async () => unusable)

    await withOneRetry(attempt, {
      deadlineAt: RETRY_MIN_REMAINING_MS - 1,
      now: () => 0,
      signal,
    })

    expect(attempt).toHaveBeenCalledTimes(1)
  })

  it("doesn't retry after the deadline or a cancel aborted the call", async () => {
    const controller = new AbortController()
    controller.abort()
    const attempt = vi.fn(async () => unusable)

    await withOneRetry(attempt, { ...plenty, signal: controller.signal })

    expect(attempt).toHaveBeenCalledTimes(1)
  })
})
