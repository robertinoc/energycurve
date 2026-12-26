import "server-only"

import type {
  BillingProfileRecord,
  RevenueData,
  SubscriptionPriceFact,
} from "@/lib/backstage/revenue"
import { logWarn } from "@/lib/observability/logger"
import { fetchAllRows } from "@/lib/supabase/paginate"
import { getSupabaseAdminClient } from "@/lib/supabase/server"

/**
 * Reads for the Revenue panel. Select only: nothing here writes.
 *
 * The stored Stripe payload holds the customer's name and address, so it is
 * never selected whole: only the subscription's id, price lines and discounts
 * come out. Payloads are dropped after 90 days (retention-service).
 */

interface PriceEventRow {
  id: string
  subscription_id: string | null
  items: unknown
  discounts: unknown
  discount: unknown
  processed_at: string
}

interface EventRow {
  id: string
  profile_id: string | null
  processed_at: string
}

function priceFact(row: PriceEventRow): SubscriptionPriceFact | null {
  if (!row.subscription_id) return null

  const items = Array.isArray(row.items) ? row.items : []

  return {
    subscriptionId: row.subscription_id,
    processedAt: row.processed_at,
    discounted:
      Boolean(row.discount) ||
      (Array.isArray(row.discounts) && row.discounts.length > 0),
    lines: items.map((item) => {
      const { price, quantity } = (item ?? {}) as {
        price?: {
          unit_amount?: number | null
          currency?: string | null
          recurring?: { interval?: string; interval_count?: number } | null
        } | null
        quantity?: number
      }

      return {
        interval: price?.recurring?.interval ?? null,
        intervalCount: price?.recurring?.interval_count ?? 1,
        unitAmount: price?.unit_amount ?? null,
        currency: price?.currency ?? null,
        quantity: quantity ?? 1,
      }
    }),
  }
}

/**
 * Null when any of the reads failed: half a billing picture would put accounts
 * in the wrong list, so the panel says it can't tell.
 */
export async function getRevenueData(): Promise<RevenueData | null> {
  const supabase = getSupabaseAdminClient()
  const events = (type: string) =>
    fetchAllRows<EventRow>((from, to) =>
      supabase
        .from("billing_events")
        .select("id, profile_id, processed_at")
        .eq("type", type)
        .not("profile_id", "is", null)
        .order("id", { ascending: true })
        .range(from, to)
    )

  const [billing, endings, checkouts, prices, orphans] = await Promise.all([
    fetchAllRows<BillingProfileRecord>((from, to) =>
      supabase
        .from("profiles")
        .select(
          "id, plan_status, plan_current_period_end, plan_cancel_at, plan_cancellation_feedback, stripe_subscription_id, stripe_customer_id"
        )
        .order("id", { ascending: true })
        .range(from, to)
    ),
    events("customer.subscription.deleted"),
    events("checkout.session.completed"),
    fetchAllRows<PriceEventRow>((from, to) =>
      supabase
        .from("billing_events")
        .select(
          "id, processed_at, subscription_id:payload->data->object->>id, items:payload->data->object->items->data, discounts:payload->data->object->discounts, discount:payload->data->object->discount"
        )
        .in("type", ["customer.subscription.created", "customer.subscription.updated"])
        .not("payload", "is", null)
        .order("id", { ascending: true })
        .range(from, to)
    ),
    supabase
      .from("billing_events")
      .select("id", { count: "exact", head: true })
      .eq("type", "checkout.session.completed")
      .is("profile_id", null),
  ])

  const failed = [billing, endings, checkouts, prices].find(
    (result) => result.error || result.truncated
  )

  if (failed) {
    logWarn("backstage.revenue_unavailable", {
      reason: String(
        (failed.error as { message?: unknown } | null)?.message ?? "row ceiling reached"
      ),
    })

    return null
  }

  const attributed = (rows: EventRow[]) =>
    rows.map((row) => ({ profile_id: row.profile_id!, processed_at: row.processed_at }))

  return {
    billing: billing.rows,
    endings: attributed(endings.rows),
    checkouts: attributed(checkouts.rows),
    priceFacts: prices.rows.flatMap((row) => priceFact(row) ?? []),
    orphanCheckouts: orphans.error ? null : (orphans.count ?? null),
  }
}
