import "server-only"

import {
  buildAiUsageReport,
  type AiQuotaRow,
  type AiRunRow,
  type AiUsageProfile,
  type AiUsageRead,
  type AiUsageReport,
} from "@/lib/backstage/ai-usage"
import { logError, logWarn } from "@/lib/observability/logger"
import { fetchAllRows, type PaginatedResult } from "@/lib/supabase/paginate"
import { getSupabaseAdminClient } from "@/lib/supabase/server"

/**
 * The reads behind the backstage "AI usage" tab.
 *
 * Three independent reads, each allowed to fail on its own: a missing
 * `smart_order_runs` (migration 0035 not run in this environment) costs the
 * all-plans column, not the page, and a failed `profiles` read costs the plan
 * split and the emails, not the counts. Every read pages past PostgREST's
 * 1,000 rows — a short answer that looks complete is the failure the backstage
 * has already had once (lote 18).
 *
 * Read-only, and only the columns the report uses: `feature_usage` without its
 * timestamps, `profiles` without anything but the address the backstage already
 * names people by and the plan, `smart_order_runs` without reasons or timings.
 */

/** Postgres 42P01 / PostgREST PGRST205: the table isn't there (migration not run). */
function isMissingTable(error: unknown): boolean {
  const { code, message } = (error ?? {}) as { code?: unknown; message?: unknown }

  return (
    code === "42P01" ||
    code === "PGRST205" ||
    /does not exist|could not find the table/i.test(String(message ?? ""))
  )
}

function toRead<TIn, TOut>(
  table: string,
  result: PaginatedResult<TIn>,
  map: (row: TIn) => TOut | null
): AiUsageRead<TOut> {
  if (result.error) {
    const notMigrated = isMissingTable(result.error)
    logWarn("backstage.ai_usage_read_failed", {
      table,
      notMigrated,
      reason: String((result.error as { message?: unknown })?.message ?? result.error),
    })

    return { available: false, cause: notMigrated ? "not_migrated" : "read_failed" }
  }

  if (result.truncated) {
    logError("backstage.table_truncated", new Error(`${table} hit the row ceiling`), {
      table,
      rows: result.rows.length,
    })
  }

  return {
    available: true,
    truncated: result.truncated,
    rows: result.rows.map(map).filter((row): row is TOut => row !== null),
  }
}

export async function getAiUsageReport(now: Date = new Date()): Promise<AiUsageReport> {
  const supabase = getSupabaseAdminClient()

  const [quota, runs, profiles] = await Promise.all([
    fetchAllRows<{ profile_id: string; period_start: string; used: number }>((from, to) =>
      supabase
        .from("feature_usage")
        .select("id, profile_id, period_start, used")
        .eq("capability", "ai_ordering")
        .order("id", { ascending: true })
        .range(from, to)
    ),
    fetchAllRows<{ created_at: string; source: string }>((from, to) =>
      supabase
        .from("smart_order_runs")
        .select("id, created_at, source")
        .order("id", { ascending: true })
        .range(from, to)
    ),
    fetchAllRows<{ id: string; email: string; plan: string; plan_status: string | null }>(
      (from, to) =>
        supabase
          .from("profiles")
          .select("id, email, plan, plan_status")
          .order("id", { ascending: true })
          .range(from, to)
    ),
  ])

  return buildAiUsageReport({
    now,
    courtesyList: process.env.COMP_PRO_PLUS_EMAILS,
    quota: toRead<{ profile_id: string; period_start: string; used: number }, AiQuotaRow>(
      "feature_usage",
      quota,
      (row) => ({
        profileId: row.profile_id,
        periodStart: String(row.period_start),
        used: Number(row.used) || 0,
      })
    ),
    runs: toRead<{ created_at: string; source: string }, AiRunRow>(
      "smart_order_runs",
      runs,
      (row) =>
        row.source === "claude" || row.source === "fallback"
          ? { createdAt: row.created_at, source: row.source }
          : null
    ),
    profiles: toRead<
      { id: string; email: string; plan: string; plan_status: string | null },
      AiUsageProfile
    >("profiles", profiles, (row) => ({
      id: row.id,
      email: row.email,
      plan: row.plan,
      planStatus: row.plan_status,
    })),
  })
}
