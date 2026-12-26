import { isPayingCategory } from "@/lib/backstage/plan-category"
import type { BackstageUserRow } from "@/lib/backstage/users"
import type { Plan } from "@/lib/product/plans"

/**
 * Who pays, who stopped and why, and what that adds up to a month. Pure: the
 * reads live in `services/backstage-revenue-service.ts`.
 *
 * "Completed a checkout" is the evidence used for "paid", from billing_events.
 * It is not proof that money moved: a 100% promotion code completes one too.
 * Courtesy accounts are left out of every list, as in the Paying card.
 */

export interface BillingProfileRecord {
  id: string
  plan_current_period_end: string | null
  plan_cancel_at: string | null
  plan_cancellation_feedback: string | null
  plan_status: string | null
  stripe_subscription_id: string | null
  /** Only to link to the customer in Stripe's dashboard. */
  stripe_customer_id?: string | null
}

/** One price line of a subscription, as a stored Stripe event carried it. */
export interface SubscriptionPriceLine {
  interval: string | null
  intervalCount: number
  /** In the currency's minor unit (cents). */
  unitAmount: number | null
  currency: string | null
  quantity: number
}

export interface SubscriptionPriceFact {
  subscriptionId: string
  processedAt: string
  lines: SubscriptionPriceLine[]
  discounted: boolean
}

export interface RevenueData {
  billing: BillingProfileRecord[]
  /** `customer.subscription.deleted`, one row per event. */
  endings: Array<{ profile_id: string; processed_at: string }>
  priceFacts: SubscriptionPriceFact[]
  /** `checkout.session.completed`, one row per event (not only the first). */
  checkouts: Array<{ profile_id: string; processed_at: string }>
  /** Completed checkouts whose account was deleted. Null = could not count. */
  orphanCheckouts: number | null
}

type PaidFields = Pick<BackstageUserRow, "plan" | "paidAt">

export function hasEverPaid(user: PaidFields): boolean {
  return user.plan !== "courtesy" && (user.paidAt !== null || isPayingCategory(user.plan))
}

/** Completed a checkout once and is on no paid plan today. */
export function hasStoppedPaying(user: PaidFields): boolean {
  return user.plan === "free" && user.paidAt !== null
}

export type BillingCadence = "monthly" | "yearly"

export interface PayingRow {
  id: string
  account: string
  plan: Plan
  /** The first completed checkout on record. Null = none in the log. */
  firstCheckoutAt: string | null
  /** A subscription was deleted after that checkout: it may not be continuous. */
  endedSinceFirstCheckout: boolean
  nextRenewalAt: string | null
  cancelAt: string | null
  pastDue: boolean
  cadence: BillingCadence | null
}

export interface StoppedRow {
  id: string
  account: string
  firstCheckoutAt: string
  /** Null = no deletion event on record; `status` says where it stands. */
  endedAt: string | null
  status: string | null
  reason: string | null
}

export type MonthlyEstimate =
  | {
      available: true
      /** List price per month in cents; a yearly price counts as a twelfth. */
      cents: number
      currency: string
      subscriptions: number
    }
  | { available: false; why: string }

export interface RevenueReport {
  paying: PayingRow[]
  stopped: StoppedRow[]
  estimate: MonthlyEstimate
  courtesyWithCheckout: number
}

function latestFacts(
  facts: SubscriptionPriceFact[]
): Map<string, SubscriptionPriceFact> {
  const latest = new Map<string, SubscriptionPriceFact>()

  for (const fact of facts) {
    const previous = latest.get(fact.subscriptionId)

    if (!previous || fact.processedAt > previous.processedAt) {
      latest.set(fact.subscriptionId, fact)
    }
  }

  return latest
}

function cadenceOf(fact: SubscriptionPriceFact | undefined): BillingCadence | null {
  const intervals = new Set(fact?.lines.map((line) => line.interval))

  if (intervals.size !== 1) return null
  if (intervals.has("month")) return "monthly"

  return intervals.has("year") ? "yearly" : null
}

/** Monthly list price of one subscription in cents, or why it can't be said. */
function monthlyCents(
  fact: SubscriptionPriceFact | undefined
): { cents: number; currency: string } | { why: string } {
  if (!fact || fact.lines.length === 0) {
    return { why: "no stored Stripe event with its price" }
  }

  if (fact.discounted) {
    return { why: "a discount applies, so list price is not what is charged" }
  }

  let cents = 0
  const currencies = new Set<string>()

  for (const line of fact.lines) {
    const months =
      line.interval === "month" ? 1 : line.interval === "year" ? 12 : null

    if (months === null || line.unitAmount === null || !line.currency) {
      return { why: "its stored price has no monthly or yearly amount" }
    }

    cents += (line.unitAmount * line.quantity) / (months * line.intervalCount)
    currencies.add(line.currency)
  }

  return currencies.size === 1
    ? { cents, currency: [...currencies][0]! }
    : { why: "its lines are in different currencies" }
}

/**
 * All or nothing: a total that silently skips the accounts it can't price
 * would read as the whole revenue.
 */
function estimateMonthly(
  facts: Array<SubscriptionPriceFact | undefined>
): MonthlyEstimate {
  if (facts.length === 0) {
    return { available: false, why: "Nobody is on a paid plan today." }
  }

  const priced = facts.map(monthlyCents)
  const failures = priced.flatMap((result) => ("why" in result ? [result.why] : []))

  if (failures.length > 0) {
    const counts = new Map<string, number>()

    for (const why of failures) counts.set(why, (counts.get(why) ?? 0) + 1)

    const detail = [...counts].map(([why, count]) => `${count}: ${why}`).join("; ")

    return {
      available: false,
      why: `Not estimated. Monthly or yearly can't be established for ${failures.length} of ${facts.length} paying accounts (${detail}).`,
    }
  }

  const amounts = priced as Array<{ cents: number; currency: string }>

  if (new Set(amounts.map((amount) => amount.currency)).size > 1) {
    return { available: false, why: "Not estimated: subscriptions are in different currencies." }
  }

  return {
    available: true,
    cents: Math.round(amounts.reduce((sum, amount) => sum + amount.cents, 0)),
    currency: amounts[0]!.currency,
    subscriptions: amounts.length,
  }
}

export function buildRevenueReport(
  users: BackstageUserRow[],
  data: RevenueData
): RevenueReport {
  const billing = new Map(data.billing.map((record) => [record.id, record]))
  const facts = latestFacts(data.priceFacts)
  const endedAt = new Map<string, string>()

  for (const ending of data.endings) {
    const previous = endedAt.get(ending.profile_id)

    if (!previous || ending.processed_at > previous) {
      endedAt.set(ending.profile_id, ending.processed_at)
    }
  }

  const account = (user: BackstageUserRow) => user.name ?? user.email
  const payingUsers = users.filter((user) => isPayingCategory(user.plan))
  const factOf = (id: string) => {
    const subscriptionId = billing.get(id)?.stripe_subscription_id

    return subscriptionId ? facts.get(subscriptionId) : undefined
  }

  const paying = payingUsers
    .map((user): PayingRow => {
      const record = billing.get(user.id)
      const ended = endedAt.get(user.id)

      return {
        id: user.id,
        account: account(user),
        plan: user.plan as Plan,
        firstCheckoutAt: user.paidAt,
        endedSinceFirstCheckout: Boolean(ended && user.paidAt && ended > user.paidAt),
        nextRenewalAt: record?.plan_cancel_at
          ? null
          : (record?.plan_current_period_end ?? null),
        cancelAt: record?.plan_cancel_at ?? null,
        pastDue: record?.plan_status === "past_due",
        cadence: cadenceOf(factOf(user.id)),
      }
    })
    .sort((a, b) => (a.firstCheckoutAt ?? "").localeCompare(b.firstCheckoutAt ?? ""))

  const stopped = users
    .filter(hasStoppedPaying)
    .map((user): StoppedRow => {
      const record = billing.get(user.id)

      return {
        id: user.id,
        account: account(user),
        firstCheckoutAt: user.paidAt!,
        endedAt: endedAt.get(user.id) ?? null,
        status: record?.plan_status ?? null,
        reason: record?.plan_cancellation_feedback ?? null,
      }
    })
    .sort((a, b) => (b.endedAt ?? "").localeCompare(a.endedAt ?? ""))

  return {
    paying,
    stopped,
    estimate: estimateMonthly(payingUsers.map((user) => factOf(user.id))),
    courtesyWithCheckout: users.filter(
      (user) => user.plan === "courtesy" && user.paidAt !== null
    ).length,
  }
}
