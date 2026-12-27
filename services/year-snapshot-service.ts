import "server-only"

import { fetchMonthlyCheckouts } from "@/lib/backstage/posthog-reporting"
import {
  buildYearSnapshot,
  type SnapshotRead,
  type YearSnapshot,
} from "@/lib/backstage/year-snapshot"
import { logError, logWarn } from "@/lib/observability/logger"
import { fetchAllRows, type PaginatedResult } from "@/lib/supabase/paginate"
import { getSupabaseAdminClient } from "@/lib/supabase/server"
import { readMonthlyPlanCounts } from "@/services/monthly-plan-counts-service"

/**
 * The reads behind the backstage Year pages.
 *
 * Each one fails on its own: a missing table or a silent PostHog costs its rows,
 * which then read "no data", and not the page. Every table read pages past
 * PostgREST's 1,000 rows. What leaves this file is the aggregate: the emails and
 * ids it reads stay here.
 */

function toRead<TIn, TOut>(
  table: string,
  result: PaginatedResult<TIn>,
  map: (row: TIn) => TOut
): SnapshotRead<TOut> {
  if (result.error) {
    logWarn("backstage.year_snapshot_read_failed", {
      table,
      reason: String((result.error as { message?: unknown })?.message ?? result.error),
    })

    return { available: false }
  }

  if (result.truncated) {
    logError("backstage.table_truncated", new Error(`${table} hit the row ceiling`), {
      table,
      rows: result.rows.length,
    })
  }

  return { available: true, truncated: result.truncated, rows: result.rows.map(map) }
}

export async function getYearSnapshot(
  year: number,
  now: Date = new Date()
): Promise<YearSnapshot> {
  const supabase = getSupabaseAdminClient()

  const [profiles, playlists, analyses, payments, firstBillingRow, allowance, runs, checkouts, planCounts] =
    await Promise.all([
      fetchAllRows<{ id: string; email: string; created_at: string; plan: string; plan_status: string | null }>(
        (from, to) =>
          supabase
            .from("profiles")
            .select("id, email, created_at, plan, plan_status")
            .order("id", { ascending: true })
            .range(from, to)
      ),
      fetchAllRows<{ user_id: string; created_at: string }>((from, to) =>
        supabase
          .from("playlists")
          .select("id, user_id, created_at")
          .order("id", { ascending: true })
          .range(from, to)
      ),
      fetchAllRows<{ user_id: string; created_at: string }>((from, to) =>
        supabase
          .from("analyses")
          .select("id, user_id, created_at")
          .order("id", { ascending: true })
          .range(from, to)
      ),
      fetchAllRows<{ profile_id: string | null; processed_at: string }>((from, to) =>
        supabase
          .from("billing_events")
          .select("id, profile_id, processed_at")
          .eq("type", "checkout.session.completed")
          .not("profile_id", "is", null)
          .order("id", { ascending: true })
          .range(from, to)
      ),
      supabase
        .from("billing_events")
        .select("processed_at")
        .order("processed_at", { ascending: true })
        .limit(1),
      fetchAllRows<{ period_start: string; used: number }>((from, to) =>
        supabase
          .from("feature_usage")
          .select("id, period_start, used")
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
      fetchMonthlyCheckouts(year),
      readMonthlyPlanCounts(),
    ])

  const activity = (row: { user_id: string; created_at: string }) => ({
    profileId: row.user_id,
    at: row.created_at,
  })

  if (firstBillingRow.error) {
    logWarn("backstage.year_snapshot_read_failed", {
      table: "billing_events",
      reason: firstBillingRow.error.message,
    })
  }

  return buildYearSnapshot({
    year,
    now,
    courtesyList: process.env.COMP_PRO_PLUS_EMAILS,
    profiles: toRead("profiles", profiles, (row) => ({
      id: row.id,
      email: row.email,
      createdAt: row.created_at,
      plan: row.plan,
      planStatus: row.plan_status,
    })),
    playlists: toRead("playlists", playlists, activity),
    analyses: toRead("analyses", analyses, activity),
    payments: firstBillingRow.error
      ? { available: false }
      : toRead("billing_events", payments, (row) => ({
          // The query leaves out rows without an account.
          profileId: row.profile_id!,
          at: row.processed_at,
        })),
    billingLogSince: firstBillingRow.data?.[0]?.processed_at ?? null,
    allowance: toRead("feature_usage", allowance, (row) => ({
      periodStart: String(row.period_start),
      used: Number(row.used) || 0,
    })),
    runs: toRead("smart_order_runs", runs, (row) => ({
      at: row.created_at,
      source: row.source === "claude" ? ("claude" as const) : ("fallback" as const),
    })),
    checkouts,
    planCounts,
  })
}
