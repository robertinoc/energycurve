import { beforeEach, describe, expect, it, vi } from "vitest"

/**
 * The write must never cost the DJ their order, and the read must tell "the
 * table isn't there" apart from "the read failed" apart from "nothing ran".
 */

const insert = vi.fn()
const select = vi.fn()
const logError = vi.fn()
const logWarn = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("@/lib/observability/logger", () => ({ logError, logWarn, logInfo: vi.fn() }))
vi.mock("@/lib/supabase/server", () => ({
  getSupabaseAdminClient: () => ({
    from: () => ({
      insert,
      select: () => ({
        gte: () => ({ order: () => ({ limit: select }) }),
      }),
    }),
  }),
}))

const { recordSmartOrderRun, readRecentSmartOrderRuns } = await import(
  "@/services/smart-order-run-service"
)

beforeEach(() => {
  vi.clearAllMocks()
})

describe("recordSmartOrderRun", () => {
  it("writes the source, and the reason only for a fallback", async () => {
    insert.mockResolvedValue({ error: null })

    await recordSmartOrderRun({ source: "fallback", reason: "unfunded" })
    await recordSmartOrderRun({ source: "claude", reason: null })

    expect(insert).toHaveBeenNthCalledWith(1, {
      source: "fallback",
      reason: "unfunded",
      duration_ms: null,
      track_count: null,
      attempts: null,
      repaired: false,
      answer_problem: null,
      ids_missing: null,
      ids_unknown: null,
      ids_duplicated: null,
    })
    expect(insert).toHaveBeenNthCalledWith(2, {
      source: "claude",
      reason: null,
      duration_ms: null,
      track_count: null,
      attempts: null,
      repaired: false,
      answer_problem: null,
      ids_missing: null,
      ids_unknown: null,
      ids_duplicated: null,
    })
  })

  it("logs a failed write instead of throwing it at the ordering", async () => {
    insert.mockResolvedValue({ error: { message: "boom" } })
    await expect(recordSmartOrderRun({ source: "fallback", reason: "timeout" })).resolves.toBeUndefined()

    insert.mockRejectedValue(new Error("network"))
    await expect(recordSmartOrderRun({ source: "claude", reason: null })).resolves.toBeUndefined()

    expect(logError).toHaveBeenCalledTimes(2)
  })
})

describe("recording how long it took", () => {
  it("writes the duration and the set size", async () => {
    insert.mockResolvedValue({ error: null })

    await recordSmartOrderRun({
      source: "claude",
      reason: null,
      durationMs: 39_124.6,
      trackCount: 80,
    })

    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({
        source: "claude",
        reason: null,
        duration_ms: 39_125,
        track_count: 80,
      })
    )
  })

  it("still records who made the order before migration 0036 runs", async () => {
    // The alarm depends on source and reason; it must not wait on the newer
    // columns.
    // Before 0036 there is no 0040 either: both newer inserts are refused.
    const missing = {
      error: {
        code: "PGRST204",
        message: "Could not find the 'duration_ms' column of 'smart_order_runs'",
      },
    }
    insert
      .mockResolvedValueOnce(missing)
      .mockResolvedValueOnce(missing)
      .mockResolvedValueOnce({ error: null })

    await recordSmartOrderRun({
      source: "fallback",
      reason: "timeout",
      durationMs: 120_000,
      trackCount: 43,
    })

    expect(insert).toHaveBeenNthCalledWith(3, { source: "fallback", reason: "timeout" })
    expect(logError).not.toHaveBeenCalled()
  })
})

describe("recording what was wrong with the answer (migration 0040)", () => {
  it("writes the attempts, the repair and the counts", async () => {
    insert.mockResolvedValue({ error: null })

    await recordSmartOrderRun({
      source: "claude",
      reason: null,
      durationMs: 9_000,
      trackCount: 56,
      attempts: 1,
      repaired: true,
      diagnosis: { problem: "mismatch", missing: 1, unknown: 0, duplicated: 1 },
    })

    expect(insert).toHaveBeenCalledWith({
      source: "claude",
      reason: null,
      duration_ms: 9_000,
      track_count: 56,
      attempts: 1,
      repaired: true,
      answer_problem: "mismatch",
      ids_missing: 1,
      ids_unknown: 0,
      ids_duplicated: 1,
    })
  })

  it("still records duration and set size before 0040 runs", async () => {
    insert
      .mockResolvedValueOnce({
        error: {
          code: "PGRST204",
          message: "Could not find the 'attempts' column of 'smart_order_runs'",
        },
      })
      .mockResolvedValueOnce({ error: null })

    await recordSmartOrderRun({
      source: "fallback",
      reason: "invalid_answer",
      durationMs: 8_000,
      trackCount: 56,
      attempts: 2,
      diagnosis: { problem: "unparsed", missing: null, unknown: null, duplicated: null },
    })

    expect(insert).toHaveBeenNthCalledWith(2, {
      source: "fallback",
      reason: "invalid_answer",
      duration_ms: 8_000,
      track_count: 56,
    })
    expect(logError).not.toHaveBeenCalled()
  })
})

describe("readRecentSmartOrderRuns", () => {
  it("reports a missing table as not migrated", async () => {
    select.mockResolvedValue({
      data: null,
      error: { code: "PGRST205", message: "Could not find the table 'public.smart_order_runs'" },
    })

    await expect(readRecentSmartOrderRuns()).resolves.toEqual({
      available: false,
      cause: "not_migrated",
    })
  })

  it("reports any other error as a failed read", async () => {
    select.mockResolvedValue({ data: null, error: { code: "57014", message: "timeout" } })

    await expect(readRecentSmartOrderRuns()).resolves.toEqual({
      available: false,
      cause: "read_failed",
    })
  })

  it("returns an empty, available record when nothing ran", async () => {
    select.mockResolvedValue({ data: [], error: null })

    await expect(readRecentSmartOrderRuns()).resolves.toEqual({ available: true, runs: [] })
  })
})
