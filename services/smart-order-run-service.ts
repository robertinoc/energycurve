import "server-only"

import {
  SMART_ORDER_WINDOW_DAYS,
  toSmartOrderRuns,
  type SmartOrderRunsRead,
} from "@/lib/backstage/smart-order-health"
import { logError, logWarn } from "@/lib/observability/logger"
import type { AnswerDiagnosis } from "@/lib/smart-order/answer"
import type { SmartOrderFallbackReason } from "@/lib/smart-order/stream"
import { getSupabaseAdminClient } from "@/lib/supabase/server"

/**
 * Who made each smart ordering: the AI, or the heuristic and why.
 *
 * The backstage reads this to say whether smart ordering is working (see
 * `lib/backstage/smart-order-health.ts`). Before it existed, the only record was
 * a log line, and the feature that carries the paid plans fell back for weeks
 * without anything noticing.
 */

/**
 * Records one ordering. Never throws, and never changes what the DJ gets: the
 * order is already decided when this runs, and a monitoring write that failed
 * must not turn into a failed ordering. A failure is logged instead — and the
 * panel can't see it, which is the one gap this leaves.
 *
 * `durationMs` and `trackCount` need migration 0036; `attempts`, `repaired`
 * and the answer diagnosis need 0040. Until each runs, the write is retried
 * without its columns, newest first, so the record of who made the order —
 * which the alarm depends on — never waits on the newer columns.
 */
export async function recordSmartOrderRun(run: {
  source: "claude" | "fallback"
  reason: SmartOrderFallbackReason | null
  durationMs?: number
  trackCount?: number
  attempts?: number
  repaired?: boolean
  diagnosis?: AnswerDiagnosis | null
}): Promise<void> {
  const base = {
    source: run.source,
    reason: run.source === "claude" ? null : (run.reason ?? "error"),
  }
  const timing = {
    ...base,
    duration_ms:
      run.durationMs === undefined ? null : Math.max(0, Math.round(run.durationMs)),
    track_count: run.trackCount ?? null,
  }
  // Counts only: nothing here names a track or a person.
  const answer = {
    ...timing,
    attempts: run.attempts ?? null,
    repaired: run.repaired ?? false,
    answer_problem: run.diagnosis?.problem ?? null,
    ids_missing: run.diagnosis?.missing ?? null,
    ids_unknown: run.diagnosis?.unknown ?? null,
    ids_duplicated: run.diagnosis?.duplicated ?? null,
  }

  try {
    const client = getSupabaseAdminClient()
    let { error } = await client.from("smart_order_runs").insert(answer)

    if (error && isMissingColumn(error)) {
      ;({ error } = await client.from("smart_order_runs").insert(timing))
    }

    if (error && isMissingColumn(error)) {
      ;({ error } = await client.from("smart_order_runs").insert(base))
    }

    if (error) {
      logError("smart_order.run_record_failed", error, { source: run.source })
    }
  } catch (error) {
    logError("smart_order.run_record_failed", error, { source: run.source })
  }
}

/**
 * Postgres says 42703 for an unknown column; PostgREST says PGRST204 when the
 * column isn't in its schema cache. Either way migration 0036 or 0040 hasn't
 * run here.
 */
function isMissingColumn(error: { code?: unknown; message?: unknown }): boolean {
  return (
    error.code === "42703" ||
    error.code === "PGRST204" ||
    /(duration_ms|track_count|attempts|repaired|answer_problem|ids_missing|ids_unknown|ids_duplicated)/.test(
      String(error.message ?? "")
    )
  )
}

/**
 * Postgres says 42P01 for a missing relation; PostgREST says PGRST205 when the
 * table isn't in its schema cache. Either way the migration hasn't run here.
 */
function isMissingTable(error: { code?: unknown; message?: unknown }): boolean {
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    (/smart_order_runs/.test(String(error.message ?? "")) &&
      /does not exist|could not find/i.test(String(error.message ?? "")))
  )
}

/** The runs inside the panel's window, or why they can't be read. */
export async function readRecentSmartOrderRuns(
  now: Date = new Date(),
  windowDays: number = SMART_ORDER_WINDOW_DAYS
): Promise<SmartOrderRunsRead> {
  const since = new Date(now.getTime() - windowDays * 24 * 60 * 60 * 1000)

  try {
    const select = (columns: string) =>
      getSupabaseAdminClient()
        .from("smart_order_runs")
        .select(columns)
        .gte("created_at", since.toISOString())
        .order("created_at", { ascending: false })
        // Far above any real week: one row per ordering, and orderings are
        // rate-limited per person. Capped so a runaway can't load the panel.
        .limit(5000)

    let { data, error } = await select(
      "created_at, source, reason, duration_ms, track_count"
    )

    // Before migration 0036 the panel still answers whether smart ordering
    // works; it just can't say how long it takes.
    if (error && isMissingColumn(error) && !isMissingTable(error)) {
      ;({ data, error } = await select("created_at, source, reason"))
    }

    if (error) {
      const notMigrated = isMissingTable(error)
      logWarn("backstage.smart_order_runs_unavailable", {
        reason: String(error.message ?? error),
        notMigrated,
      })
      return { available: false, cause: notMigrated ? "not_migrated" : "read_failed" }
    }

    return {
      available: true,
      runs: toSmartOrderRuns(
        (data ?? []) as unknown as Parameters<typeof toSmartOrderRuns>[0]
      ),
    }
  } catch (error) {
    logWarn("backstage.smart_order_runs_unavailable", {
      reason: error instanceof Error ? error.message : String(error),
      notMigrated: false,
    })
    return { available: false, cause: "read_failed" }
  }
}

/**
 * How many orderings fell back for `reason` since `since`, or null when that
 * can't be read. Only a count: the alert mail that reads this says "how much",
 * never "who" — the table has no person in it to begin with.
 */
export async function countRecentFallbacks(
  reason: SmartOrderFallbackReason,
  since: Date
): Promise<number | null> {
  try {
    const { count, error } = await getSupabaseAdminClient()
      .from("smart_order_runs")
      .select("id", { count: "exact", head: true })
      .eq("source", "fallback")
      .eq("reason", reason)
      .gte("created_at", since.toISOString())

    if (error) {
      logWarn("smart_order.fallback_count_unavailable", {
        reason,
        cause: String(error.message ?? error),
      })
      return null
    }

    return typeof count === "number" ? count : null
  } catch (error) {
    logWarn("smart_order.fallback_count_unavailable", {
      reason,
      cause: error instanceof Error ? error.message : String(error),
    })
    return null
  }
}
