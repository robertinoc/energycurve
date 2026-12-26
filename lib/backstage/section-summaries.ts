/**
 * The numbers each closed «Details» section shows in its header, and the one
 * line above the cards when something needs a person. Built from the same data
 * as the panels inside, so a header can't say something its panel doesn't.
 */
import type { ChannelSlice } from "@/lib/backstage/acquisition"
import { CHANNEL_META } from "@/lib/backstage/channels"
import { countryName } from "@/lib/backstage/country"
import { percentOf } from "@/lib/backstage/rates"
import type { RevenueReport } from "@/lib/backstage/revenue"
import type { SmartOrderHealth } from "@/lib/backstage/smart-order-health"

export type SectionId = "revenue" | "origin" | "audience" | "operations"

/** A privacy request this close to its deadline (or past it) needs action. */
export const PRIVACY_DUE_SOON_DAYS = 7

const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`

export function failingPayments(report: RevenueReport): number {
  return (
    report.paying.filter((row) => row.pastDue).length +
    report.stopped.filter((row) => row.status === "past_due").length
  )
}

export function revenueSummary(report: RevenueReport | null): string {
  if (!report) return "billing could not be read"

  const { estimate } = report
  const money = estimate.available
    ? `${new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: estimate.currency.toUpperCase(),
      }).format(estimate.cents / 100)} a month`
    : "revenue not estimated"

  return [
    money,
    `${report.paying.length} paying`,
    `${plural(failingPayments(report), "payment")} failing`,
    `${report.stopped.length} stopped`,
  ].join(" · ")
}

export function originSummary(channels: ChannelSlice[]): string {
  const total = channels.reduce((sum, slice) => sum + slice.count, 0)

  if (total === 0) return "no signups in this period"

  const unknown = channels.find((slice) => slice.channel === "unknown")?.count ?? 0
  const top = channels
    .filter((slice) => slice.channel !== "unknown" && slice.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 2)
    .map((slice) => `${CHANNEL_META[slice.channel].label} ${slice.count}`)

  return [`${percentOf(unknown, total) ?? `${unknown} of ${total}`} unknown`, ...top].join(" · ")
}

/** `countries` comes from `countBy`: most users first. */
export function audienceSummary(countries: Array<{ key: string; count: number }>): string {
  if (countries.length === 0) return "no countries recorded"

  return [
    plural(countries.length, "country", "countries"),
    ...countries.slice(0, 2).map((row) => `${countryName(row.key)} ${row.count}`),
  ].join(" · ")
}

const SMART_ORDER_STATE: Record<SmartOrderHealth["state"], string> = {
  healthy: "smart ordering working",
  degraded: "smart ordering falling back",
  down: "smart ordering down",
  unknown: "smart ordering unknown",
  idle: "smart ordering unused",
}

export function operationsSummary(input: {
  privacyRequests: number
  deletions: number
  health: SmartOrderHealth
}): string {
  return [
    plural(input.privacyRequests, "privacy request"),
    plural(input.deletions, "deletion"),
    SMART_ORDER_STATE[input.health.state],
  ].join(" · ")
}

/** One problem that needs a person. `key` says which one, so hiding it hides only it. */
export interface HealthProblem {
  key: string
  kind:
    | "ai_down"
    | "ai_degraded"
    | "ai_unknown"
    | "privacy"
    | "deletion"
    | "billing"
    | "payment"
    | "posthog_unset"
    | "posthog_down"
    | "posthog_cut"
  section: SectionId
  /** A real risk: it can only be put off for 24 hours. */
  snooze: boolean
  /** Privacy requests only. */
  daysUntilDue?: number
  /** Failing payments only. */
  account?: { id: string; email: string; name: string | null; stripeUrl: string | null }
}

export interface FailingAccount {
  id: string
  email: string
  name: string | null
  /** End of the period whose charge failed. */
  periodEnd: string | null
  stripeCustomerId: string | null
}

/** The accounts behind `failingPayments`, with what the line needs about each. */
export function failingAccounts(
  report: RevenueReport,
  users: Array<{ id: string; email: string; name: string | null }>,
  billing: Array<{
    id: string
    plan_current_period_end: string | null
    stripe_customer_id?: string | null
  }>
): FailingAccount[] {
  const ids = [
    ...report.paying.filter((row) => row.pastDue),
    ...report.stopped.filter((row) => row.status === "past_due"),
  ].map((row) => row.id)

  return users
    .filter((user) => ids.includes(user.id))
    .map((user) => {
      const record = billing.find((row) => row.id === user.id)

      return {
        id: user.id,
        email: user.email,
        name: user.name,
        periodEnd: record?.plan_current_period_end ?? null,
        stripeCustomerId: record?.stripe_customer_id ?? null,
      }
    })
}

/** A link only: nothing here talks to Stripe. */
export const stripeCustomerUrl = (customerId: string, testMode: boolean) =>
  `https://dashboard.stripe.com/${testMode ? "test/" : ""}customers/${encodeURIComponent(customerId)}`

export function healthProblems(input: {
  health: SmartOrderHealth
  privacyRequests: Array<{ id: string; daysUntilDue: number }>
  deletions: Array<{ profileId: string; daysLeft: number }>
  /** Null when billing could not be read. */
  failing: FailingAccount[] | null
  stripeTestMode?: boolean
  posthog: { configured: boolean; truncated: boolean; failed: boolean }
}): HealthProblem[] {
  const problems: HealthProblem[] = []
  const risk = (problem: Omit<HealthProblem, "snooze">) =>
    problems.push({ ...problem, snooze: true })
  const { state } = input.health

  if (state === "down" || state === "degraded" || state === "unknown") {
    risk({ key: `ai:${state}`, kind: `ai_${state}`, section: "operations" })
  }

  for (const request of input.privacyRequests) {
    if (request.daysUntilDue <= PRIVACY_DUE_SOON_DAYS) {
      risk({
        key: `privacy:${request.id}`,
        kind: "privacy",
        section: "operations",
        daysUntilDue: request.daysUntilDue,
      })
    }
  }

  for (const deletion of input.deletions) {
    if (deletion.daysLeft < 0) {
      risk({ key: `deletion:${deletion.profileId}`, kind: "deletion", section: "operations" })
    }
  }

  if (!input.failing) {
    risk({ key: "billing:unread", kind: "billing", section: "revenue" })
  } else {
    for (const account of input.failing) {
      problems.push({
        key: `payment:${account.id}:${account.periodEnd?.slice(0, 10) ?? "unknown"}`,
        kind: "payment",
        section: "revenue",
        snooze: false,
        account: {
          id: account.id,
          email: account.email,
          name: account.name,
          stripeUrl: account.stripeCustomerId
            ? stripeCustomerUrl(account.stripeCustomerId, input.stripeTestMode ?? false)
            : null,
        },
      })
    }
  }

  const posthog = !input.posthog.configured
    ? "posthog_unset"
    : input.posthog.failed
      ? "posthog_down"
      : input.posthog.truncated
        ? "posthog_cut"
        : null

  if (posthog) {
    problems.push({ key: posthog, kind: posthog, section: "origin", snooze: false })
  }

  return problems
}

/** One entry on the line: the problems of a kind, worded together. */
export interface HealthNotice {
  section: SectionId
  text: string
  keys: string[]
  snooze: boolean
  /** Set when it is about exactly one account's payment. */
  account?: HealthProblem["account"]
}

const TEXT: Record<HealthProblem["kind"], (problems: HealthProblem[]) => string> = {
  ai_down: () => "Smart ordering is down",
  ai_degraded: () => "Smart ordering is falling back",
  ai_unknown: () => "Can't tell if smart ordering works",
  privacy: (problems) => {
    const soonest = Math.min(...problems.map((problem) => problem.daysUntilDue!))
    const when =
      soonest < 0 ? "overdue" : soonest === 0 ? "due today" : `due in ${plural(soonest, "day")}`

    return `${plural(problems.length, "privacy request")} ${when}`
  },
  deletion: (problems) => `${plural(problems.length, "deletion")} overdue`,
  billing: () => "Billing could not be read",
  payment: (problems) =>
    problems.length === 1
      ? `Payment failing: ${problems[0]!.account!.email}`
      : `${problems.length} payments failing`,
  posthog_unset: () => "PostHog is not set up",
  posthog_down: () => "PostHog is not answering",
  posthog_cut: () => "PostHog data is cut off",
}

export function toNotices(problems: HealthProblem[]): HealthNotice[] {
  const kinds = [...new Set(problems.map((problem) => problem.kind))]

  return kinds.map((kind) => {
    const group = problems.filter((problem) => problem.kind === kind)

    return {
      section: group[0]!.section,
      text: TEXT[kind](group),
      keys: group.map((problem) => problem.key),
      snooze: group[0]!.snooze,
      ...(kind === "payment" && group.length === 1 ? { account: group[0]!.account } : {}),
    }
  })
}
