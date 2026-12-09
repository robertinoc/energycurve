import "server-only"

import { logError } from "@/lib/observability/logger"
import { getSupabaseAdminClient } from "@/lib/supabase/server"

/**
 * The durable half of "the DJ cancelled this smart ordering".
 *
 * The in-process abort in lib/smart-order/run.ts is the fast path: when the
 * fetch abort reaches the route, the run stops and nothing is charged. On Vercel
 * that abort does not reach the route reliably, so Cancel also POSTs the run's
 * id to the cancel route, which calls `markSmartOrderCancelled` here. The
 * in-flight request then calls `consumeSmartOrderCancellation` right before it
 * would charge the quota and record the run — if the marker is there, it skips
 * both. See migration 0038.
 *
 * Both functions are fail-safe and never throw: a database hiccup (or the table
 * not existing yet, before the migration runs) must not break an ordering. The
 * cost of a missed marker is the current behaviour — a cancelled run charged —
 * not a crash, so the whole mechanism is safe to ship before the migration is
 * applied.
 */

/** Marks a run cancelled. Idempotent (order_id is the primary key). */
export async function markSmartOrderCancelled(orderId: string): Promise<void> {
  try {
    const supabase = getSupabaseAdminClient()
    const { error } = await supabase
      .from("smart_order_cancellations")
      .upsert({ order_id: orderId }, { onConflict: "order_id" })

    if (error) {
      logError("smart_order.cancel_mark_failed", error, { orderId })
    }
  } catch (error) {
    logError("smart_order.cancel_mark_failed", error, { orderId })
  }
}

/**
 * Was this run cancelled? Reads the marker and deletes it in one go, so the
 * answer is true at most once per run. Returns false on any error, which keeps
 * the ordering on its current path (charge as today) rather than failing it.
 */
export async function consumeSmartOrderCancellation(
  orderId: string
): Promise<boolean> {
  try {
    const supabase = getSupabaseAdminClient()
    const { data, error } = await supabase
      .from("smart_order_cancellations")
      .delete()
      .eq("order_id", orderId)
      .select("order_id")

    if (error) {
      logError("smart_order.cancel_consume_failed", error, { orderId })
      return false
    }

    return (data?.length ?? 0) > 0
  } catch (error) {
    logError("smart_order.cancel_consume_failed", error, { orderId })
    return false
  }
}
