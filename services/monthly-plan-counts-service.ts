import "server-only"

import { planCategory } from "@/lib/backstage/plan-category"
import type { SnapshotPlanCounts, SnapshotRead } from "@/lib/backstage/year-snapshot"
import { logWarn } from "@/lib/observability/logger"
import { fetchAllRows } from "@/lib/supabase/paginate"
import { getSupabaseAdminClient } from "@/lib/supabase/server"

/**
 * How many accounts pay for each plan and how many have it as a gift, kept once
 * a month (migration 0042). Counts only: emails are read to tell gifts apart
 * and stay here.
 */

/**
 * Writes the row of the month `now` is in, over what an earlier run left: the
 * daily cron makes the last one of the month the one that stays, and a repeated
 * delivery changes nothing.
 *
 * Throws instead of keeping a count it isn't sure of: a wrong number in a month
 * that is over can't be corrected later.
 */
export async function keepMonthlyPlanCounts(
  now: Date = new Date()
): Promise<SnapshotPlanCounts> {
  const supabase = getSupabaseAdminClient()
  const profiles = await fetchAllRows<{ email: string; plan: string; plan_status: string | null }>(
    (from, to) =>
      supabase
        .from("profiles")
        .select("id, email, plan, plan_status")
        .order("id", { ascending: true })
        .range(from, to)
  )

  if (profiles.error) throw profiles.error
  if (profiles.truncated) throw new Error("profiles hit the row ceiling")

  const categories = profiles.rows.map((row) =>
    planCategory(
      { email: row.email, plan: row.plan, planStatus: row.plan_status },
      process.env.COMP_PRO_PLUS_EMAILS
    )
  )
  const count = (kind: (typeof categories)[number]) =>
    categories.filter((category) => category === kind).length
  const counts: SnapshotPlanCounts = {
    month: now.toISOString().slice(0, 7),
    takenAt: now.toISOString(),
    pro: count("pro"),
    proPlus: count("pro_plus"),
    courtesy: count("courtesy"),
  }

  const { error } = await supabase.from("monthly_plan_counts").upsert(
    {
      month: `${counts.month}-01`,
      taken_at: counts.takenAt,
      paying_pro: counts.pro,
      paying_pro_plus: counts.proPlus,
      courtesy: counts.courtesy,
    },
    { onConflict: "month" }
  )

  if (error) throw error

  return counts
}

/** Every month kept. Unavailable until migration 0042 runs. */
export async function readMonthlyPlanCounts(): Promise<SnapshotRead<SnapshotPlanCounts>> {
  // One row a month: far from PostgREST's 1,000.
  const { data, error } = await getSupabaseAdminClient()
    .from("monthly_plan_counts")
    .select("month, taken_at, paying_pro, paying_pro_plus, courtesy")
    .order("month", { ascending: true })

  if (error) {
    logWarn("backstage.monthly_plan_counts_unavailable", { reason: error.message })

    return { available: false }
  }

  return {
    available: true,
    truncated: false,
    rows: (data ?? []).map((row) => ({
      month: String(row.month).slice(0, 7),
      takenAt: String(row.taken_at),
      pro: Number(row.paying_pro),
      proPlus: Number(row.paying_pro_plus),
      courtesy: Number(row.courtesy),
    })),
  }
}
