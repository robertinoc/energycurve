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

export interface HealthNotice {
  section: SectionId
  text: string
}

/** Empty when all is well: then nothing renders above the cards. */
export function healthNotices(input: {
  health: SmartOrderHealth
  privacyRequests: Array<{ daysUntilDue: number }>
  deletions: Array<{ daysLeft: number }>
  report: RevenueReport | null
  posthog: { configured: boolean; truncated: boolean; failed: boolean }
}): HealthNotice[] {
  const notices: HealthNotice[] = []
  const add = (section: SectionId, text: string) => notices.push({ section, text })

  if (input.health.state === "down" || input.health.state === "degraded") {
    add("operations", `Smart ordering is ${input.health.state === "down" ? "down" : "falling back"}`)
  } else if (input.health.state === "unknown") {
    add("operations", "Can't tell if smart ordering works")
  }

  const due = input.privacyRequests.filter((r) => r.daysUntilDue <= PRIVACY_DUE_SOON_DAYS)

  if (due.length > 0) {
    const soonest = Math.min(...due.map((r) => r.daysUntilDue))
    add(
      "operations",
      `${plural(due.length, "privacy request")} ${soonest < 0 ? "overdue" : soonest === 0 ? "due today" : `due in ${plural(soonest, "day")}`}`
    )
  }

  const late = input.deletions.filter((d) => d.daysLeft < 0).length

  if (late > 0) add("operations", `${plural(late, "deletion")} overdue`)

  if (!input.report) {
    add("revenue", "Billing could not be read")
  } else if (failingPayments(input.report) > 0) {
    add("revenue", `${plural(failingPayments(input.report), "payment")} failing`)
  }

  if (!input.posthog.configured) add("origin", "PostHog is not set up")
  else if (input.posthog.failed) add("origin", "PostHog is not answering")
  else if (input.posthog.truncated) add("origin", "PostHog data is cut off")

  return notices
}
