import {
  MIN_SAMPLE_FOR_RATE,
  channelOf,
  conversionBySource,
  firstAnalysisTiming,
  paidConversion,
  type AcquisitionUserInput,
} from "@/lib/backstage/acquisition"
import { CHANNEL_META, type ChannelId } from "@/lib/backstage/channels"
import { countryName } from "@/lib/backstage/country"
import type { HeardFromRow } from "@/lib/backstage/heard-from"
import { OPPORTUNITY_WORK, type OpportunityWork } from "@/lib/backstage/opportunity-work"
import { isPayingCategory } from "@/lib/backstage/plan-category"
import { percentOf } from "@/lib/backstage/rates"
import {
  buildRevenueReport,
  hasEverPaid,
  hasStoppedPaying,
  type RevenueData,
} from "@/lib/backstage/revenue"
import { failingAccounts } from "@/lib/backstage/section-summaries"
import {
  countBy,
  type BackstageUserKpis,
  type BackstageUserRow,
} from "@/lib/backstage/users"
import {
  WALL_FUNNEL_DAYS,
  checkoutsNotPaid,
  type WallEvents,
} from "@/lib/backstage/wall-funnel"

/**
 * The decision layer, as a board: a number, one line, one click.
 *
 * Every opportunity is computed live from the rows the rest of the panel shows
 * and follows the house rules: the detail names its numbers and denominators, a
 * rule below its minimum sample says nothing instead of guessing, and a source
 * that could not be read is named instead of passing for a zero.
 *
 * No text here carries a name or an address. Who they are is `accounts`, which
 * the users table opens through `?list=<id>`.
 */

export const OPPORTUNITY_SEVERITIES = ["high", "medium", "info"] as const

export type OpportunitySeverity = (typeof OPPORTUNITY_SEVERITIES)[number]

/** Most important first: money at risk, people leaving, then what to know. */
export const OPPORTUNITY_IDS = [
  "payment-failing",
  "paid-and-stopped",
  "dormant-power-users",
  "early-drop",
  "activation-trend",
  "checkout-unpaid",
  "stuck-at-wall",
  "signups-month",
  "slow-time-to-value",
  "unknown-origin",
  "channel-contrast",
  "country-no-paid",
] as const

export type OpportunityId = (typeof OPPORTUNITY_IDS)[number]

/** The name of a list, for the card and for the table it opens. */
export const OPPORTUNITY_TITLES: Record<OpportunityId, string> = {
  "payment-failing": "Payments failing",
  "paid-and-stopped": "Paid and stopped",
  "dormant-power-users": "Power users gone quiet",
  "early-drop": "Never analysed",
  "activation-trend": "New accounts that analysed",
  "checkout-unpaid": "Checkouts not paid",
  "stuck-at-wall": "At the playlist limit",
  "signups-month": "Sign-ups this month",
  "slow-time-to-value": "Time to first analysis",
  "unknown-origin": "Unknown origin",
  "channel-contrast": "Best channel",
  "country-no-paid": "Country with no payments",
}

export interface Opportunity {
  id: OpportunityId
  severity: OpportunitySeverity
  title: string
  /** The big number. */
  figure: string
  /** What it means, in one line. */
  line: string
  /** Behind «See more»: the numbers with their denominators, and what to do. */
  detail: string[]
  /** Who it is about. Never printed on the board. */
  accounts: string[]
  action?: { label: string; href: string }
  work?: OpportunityWork
  /** Already acted on, and nothing since says it didn't work. */
  solved: boolean
}

/** What isn't in the users snapshot. `null` = it could not be read. */
export interface OpportunitySources {
  revenue: RevenueData | null
  wallEvents: WallEvents | null
  heardFrom: HeardFromRow[] | null
}

/** Cohort comparisons below this many signups per side say nothing. */
export const MIN_COHORT_FOR_TREND = 10

/** Floor for a country's sample, however high the conversion rate gets. */
export const MIN_COUNTRY_FOR_SIGNAL = 10

/**
 * How unlikely a country's zero has to be before it is worth a line: under this
 * chance of happening by luck alone.
 */
export const ZERO_PAID_CHANCE = 0.05

/**
 * The smallest number of accounts in which zero payments says something.
 *
 * If accounts pay at `rate`, the chance that none of `n` pays is (1 - rate)^n.
 * The zero is expected until that drops under ZERO_PAID_CHANCE, so
 * n >= ln(0.05) / ln(1 - rate): 149 accounts at 2%, 29 at 10%. With no paid
 * account anywhere else, no zero means anything.
 *
 * Every country is tested against the same bar, so with many countries one can
 * still cross it by luck: this is a reason to look, not a finding.
 */
export function minSampleForZero(rate: number): number {
  if (rate <= 0) return Number.POSITIVE_INFINITY
  if (rate >= 1) return MIN_COUNTRY_FOR_SIGNAL

  return Math.max(
    MIN_COUNTRY_FOR_SIGNAL,
    Math.ceil(Math.log(ZERO_PAID_CHANCE) / Math.log(1 - rate))
  )
}

/** From this share of unknown origins on, the origin is worth a line. */
export const UNKNOWN_ORIGIN_SHARE = 0.3

/** Median hours to the first analysis over which it is slow. */
export const SLOW_FIRST_ANALYSIS_HOURS = 48

const DAY_MS = 24 * 60 * 60 * 1000
const FREE_PLAYLIST_LIMIT = 3

function toInput(user: BackstageUserRow): AcquisitionUserInput {
  return {
    id: user.id,
    createdAt: user.createdAt,
    plan: user.plan,
    firstTouchSource: user.firstTouchSource,
    firstTouchMedium: user.firstTouchMedium,
    firstTouchLanding: user.firstTouchLanding,
    posthogUtmSource: user.utmSource,
    posthogReferrerDomain: user.referrerDomain,
    firstAnalysisAt: user.firstAnalysisAt,
    paidAt: user.paidAt,
  }
}

function inBrackets(count: number, of: number): string {
  const rate = percentOf(count, of)

  return rate ? ` (${rate})` : ""
}

/** «45%», or «4 of 12» under the sample. */
const share = (count: number, of: number) => percentOf(count, of) ?? `${count} of ${of}`

const duration = (hours: number) =>
  hours < 48 ? `${Math.max(1, Math.round(hours))} h` : `${Math.round(hours / 24)} days`

/** This month so far against the same days of the previous one, in UTC. */
export function signupsThisMonth(users: Array<{ createdAt: string }>, now: Date) {
  const start = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
  const previousStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)
  // A shorter previous month ends before the same day arrives.
  const previousEnd = Math.min(start, previousStart + (now.getTime() - start))
  const between = (from: number, to: number) =>
    users.filter((user) => {
      const at = Date.parse(user.createdAt)

      return at >= from && at < to
    }).length

  return {
    current: between(start, now.getTime() + 1),
    previous: between(previousStart, previousEnd),
    previousWhole: between(previousStart, start),
  }
}

export function buildOpportunities(
  users: BackstageUserRow[],
  kpis: BackstageUserKpis,
  now: Date = new Date(),
  sources: OpportunitySources = { revenue: null, wallEvents: null, heardFrom: null }
): Opportunity[] {
  const out: Opportunity[] = []
  const inputs = users.map(toInput)
  const active = users.filter((user) => user.suspendedAt === null)

  function add(
    id: OpportunityId,
    severity: OpportunitySeverity,
    rest: {
      figure: string
      line: string
      detail: string[]
      title?: string
      accounts?: BackstageUserRow[] | string[]
      action?: Opportunity["action"]
      /** Shipped work only: false when the accounts since then say it didn't work. */
      solved?: boolean
    }
  ) {
    const work = OPPORTUNITY_WORK[id]
    const accounts = (rest.accounts ?? []).map((account) =>
      typeof account === "string" ? account : account.id
    )

    out.push({
      id,
      severity,
      title: rest.title ?? OPPORTUNITY_TITLES[id],
      figure: rest.figure,
      line: rest.line,
      detail: rest.detail,
      accounts,
      action:
        rest.action ??
        (accounts.length > 0
          ? { label: "See them", href: `/backstage?list=${id}#users-table` }
          : undefined),
      work,
      solved: work?.state === "shipped" && rest.solved !== false,
    })
  }

  const everPaid = users.filter(hasEverPaid)

  // Money that is not coming in.
  if (sources.revenue) {
    const failing = failingAccounts(
      buildRevenueReport(users, sources.revenue),
      users,
      sources.revenue.billing
    )

    if (failing.length > 0) {
      add("payment-failing", "high", {
        figure: String(failing.length),
        line: "Stripe could not charge them",
        accounts: failing.map((account) => account.id),
        detail: [
          "Their last charge failed. Stripe retries on its own; if every retry fails they lose the plan.",
          "Write to them before that, from the ⋮ menu in the table.",
        ],
      })
    }
  }

  const stopped = users.filter(hasStoppedPaying)

  if (stopped.length > 0) {
    add("paid-and-stopped", "high", {
      figure: String(stopped.length),
      line: "Paid once, on no paid plan today",
      accounts: stopped,
      detail: [
        `${stopped.length} of ${everPaid.length} who ever paid. Gifted accounts are left out; deleted ones can't be counted.`,
        "Ask each one why. Revenue shows when it ended and the reason, if Stripe recorded one.",
      ],
    })
  }

  // Found the value, then left: the cheapest to recover.
  const dormantPower = active.filter(
    (user) =>
      user.analysisCount >= 3 &&
      now.getTime() - new Date(user.lastSeenAt).getTime() > 30 * DAY_MS
  )

  if (dormantPower.length > 0) {
    add("dormant-power-users", "high", {
      figure: String(dormantPower.length),
      line: "3+ analyses, no visit in 30 days",
      accounts: dormantPower,
      detail: [
        "They already found the value once.",
        "The «Check-in» template (⋮ menu on any user) asks how it worked for them. One reply already says why people leave.",
      ],
    })
  }

  // Signed up, waited two weeks, never ran anything.
  const earlyDrop = active.filter(
    (user) =>
      user.analysisCount === 0 &&
      now.getTime() - new Date(user.createdAt).getTime() > 14 * DAY_MS
  )

  if (earlyDrop.length > 0) {
    add(
      "early-drop",
      kpis.totalUsers > 0 && earlyDrop.length / kpis.totalUsers >= 0.3 ? "high" : "medium",
      {
        figure: String(earlyDrop.length),
        line: "Signed up over two weeks ago, no analysis",
        accounts: earlyDrop,
        detail: [
          `${earlyDrop.length} of ${kpis.totalUsers} accounts${inBrackets(earlyDrop.length, kpis.totalUsers)}.`,
          "The «Getting started» template (⋮ menu on any user) asks what stopped them.",
        ],
      }
    )
  }

  // This month's cohort against the previous one.
  const windowStart = now.getTime() - 28 * DAY_MS
  const previousStart = now.getTime() - 56 * DAY_MS
  const recent = active.filter(
    (user) => new Date(user.createdAt).getTime() >= windowStart
  )
  const previous = active.filter((user) => {
    const joined = new Date(user.createdAt).getTime()

    return joined >= previousStart && joined < windowStart
  })

  if (recent.length >= MIN_COHORT_FOR_TREND && previous.length >= MIN_COHORT_FOR_TREND) {
    const activated = (cohort: BackstageUserRow[]) =>
      cohort.filter((user) => user.analysisCount > 0).length
    const delta =
      activated(recent) / recent.length - activated(previous) / previous.length
    const direction = delta <= -0.1 ? "falling" : delta >= 0.1 ? "improving" : "flat"
    const before = share(activated(previous), previous.length)

    add("activation-trend", direction === "falling" ? "high" : "info", {
      figure: share(activated(recent), recent.length),
      line:
        direction === "falling"
          ? `Falling: ${before} the 4 weeks before`
          : direction === "improving"
            ? `Improving: ${before} the 4 weeks before`
            : `Flat: ${before} the 4 weeks before`,
      accounts: recent.filter((user) => user.analysisCount === 0),
      action:
        activated(recent) < recent.length
          ? {
              label: "See who didn't",
              href: "/backstage?list=activation-trend#users-table",
            }
          : undefined,
      detail: [
        `Last 4 weeks: ${activated(recent)} of ${recent.length} ran an analysis. The 4 before: ${activated(previous)} of ${previous.length}, who also had more time to do it.`,
        direction === "falling"
          ? "Look at what changed between sign-up and the first analysis in the last month."
          : "What moves it is the first session: the example set and how easy the import is.",
      ],
    })
  }

  // Opened Stripe's page and didn't finish.
  if (sources.revenue && sources.wallEvents) {
    const unpaid = checkoutsNotPaid(
      users,
      sources.wallEvents,
      sources.revenue.checkouts,
      now
    )

    if (unpaid.accounts.length > 0) {
      add("checkout-unpaid", "medium", {
        figure: String(unpaid.accounts.length),
        line: `Opened the checkout in ${WALL_FUNNEL_DAYS} days, never paid`,
        accounts: unpaid.accounts,
        detail: [
          `${unpaid.accounts.length} of ${unpaid.started} accounts that opened Stripe's page in the last ${WALL_FUNNEL_DAYS} days have never completed a checkout. Gifted accounts left out.${sources.wallEvents.truncated ? " PostHog cut the read short: at least this many." : ""}`,
          "They were one step away. Ask what stopped them: price, card or doubt.",
        ],
      })
    }
  }

  // Free users sitting at the playlist wall: the upgrade shortlist.
  const atWall = active.filter(
    (user) => user.plan === "free" && user.playlistCount >= FREE_PLAYLIST_LIMIT
  )

  if (atWall.length > 0) {
    const paid = paidConversion(inputs)
    const payingToday = users.filter((user) => isPayingCategory(user.plan)).length

    add("stuck-at-wall", "medium", {
      figure: String(atWall.length),
      line: `On FREE with ${FREE_PLAYLIST_LIMIT} playlists or more`,
      accounts: atWall,
      detail: [
        `Of ${paid.signups} sign-ups, ${everPaid.length} paid at least once and ${payingToday} pay today${paid.courtesy > 0 ? ` (${paid.courtesy} gifted left out)` : ""}. «Paid» is a completed checkout or a paid plan today; a 100% promo code completes a checkout too.`,
        "This is the upgrade shortlist. If they hit the limit and stay, the question is what PRO gives them.",
      ],
    })
  }

  // Sign-ups, against the same days of last month.
  const month = signupsThisMonth(users, now)

  if (month.current + month.previous >= MIN_COHORT_FOR_TREND) {
    const gap = month.current - month.previous
    // Two standard deviations of a difference between two counts.
    const real = Math.abs(gap) >= 2 * Math.sqrt(month.current + month.previous)

    add("signups-month", real && gap < 0 ? "medium" : "info", {
      figure: String(month.current),
      line: `${month.previous} by this day last month`,
      action: { label: "See the year", href: "/backstage/year" },
      detail: [
        real
          ? `A difference of ${Math.abs(gap)} is more than chance usually explains.`
          : `A difference of ${Math.abs(gap)} is within what chance explains.`,
        `The whole of last month: ${month.previousWhole}. Months in UTC. A deleted account leaves its month, so an older month can only go down.`,
      ],
    })
  }

  // Time to value.
  const timing = firstAnalysisTiming(users, now)

  if (timing.medianHours !== null && timing.medianHours > SLOW_FIRST_ANALYSIS_HOURS) {
    const since = OPPORTUNITY_WORK["slow-time-to-value"]!.since!
    const fresh = firstAnalysisTiming(
      users.filter((user) => user.createdAt >= since),
      now
    )
    const enough =
      fresh.medianHours !== null && fresh.reached.count >= MIN_COHORT_FOR_TREND

    add("slow-time-to-value", "medium", {
      figure: duration(timing.medianHours),
      line: "Median from sign-up to first analysis",
      solved: !(enough && fresh.medianHours! > SLOW_FIRST_ANALYSIS_HOURS),
      detail: [
        `Over ${timing.reached.count} accounts that got there, old ones included.`,
        enough
          ? `Accounts created since the change: ${duration(fresh.medianHours!)}, over ${fresh.reached.count}.`
          : `Accounts created since the change that analysed: ${fresh.reached.count}, too few for a median. It takes ${MIN_COHORT_FOR_TREND}.`,
      ],
    })
  }

  // Nobody knows where they came from.
  const isUnknown = (user: BackstageUserRow) => channelOf(toInput(user)) === "unknown"
  const unknown = users.filter(isUnknown)

  if (
    users.length >= MIN_SAMPLE_FOR_RATE &&
    unknown.length / users.length >= UNKNOWN_ORIGIN_SHARE
  ) {
    const since = OPPORTUNITY_WORK["unknown-origin"]!.since!
    const answered = new Set(
      (sources.heardFrom ?? []).filter((row) => row.heard_from).map((row) => row.id)
    )
    const fresh = users.filter((user) => user.createdAt >= since)
    const stillUnknown = fresh.filter((user) => isUnknown(user) && !answered.has(user.id))
    const enough = sources.heardFrom !== null && fresh.length >= MIN_SAMPLE_FOR_RATE

    add("unknown-origin", "medium", {
      figure: share(unknown.length, users.length),
      line: "Sign-ups with no known origin",
      action: { label: "See origin", href: "/backstage#origin" },
      solved: !(enough && stillUnknown.length / fresh.length >= UNKNOWN_ORIGIN_SHARE),
      detail: [
        `${unknown.length} of ${users.length} accounts. Those from before the question can't be filled in.`,
        sources.heardFrom === null
          ? "The answers could not be read."
          : `Accounts created since the question: ${fresh.length}, of which ${stillUnknown.length} have neither an origin nor an answer.`,
      ],
    })
  }

  // The channel that activates vs the one that doesn't.
  const rated = conversionBySource(inputs)
    .rows.filter((row) => row.source !== "unknown" && row.analysed.rate !== null)
    .sort((a, b) => b.analysed.rate! - a.analysed.rate!)
  const best = rated[0]
  const worst = rated.length >= 2 ? rated[rated.length - 1]! : null

  if (best) {
    const label = (id: string) => CHANNEL_META[id as ChannelId]?.label ?? id
    const counts = (row: typeof best) =>
      `${label(row.source)}: ${row.analysed.count} of ${row.analysed.of} sign-ups ran an analysis (${Math.round(row.analysed.rate! * 100)}%)`

    add("channel-contrast", "info", {
      title: `Best channel: ${label(best.source)}`,
      figure: `${Math.round(best.analysed.rate! * 100)}%`,
      line: "Of its sign-ups ran an analysis",
      action: { label: "See origin", href: "/backstage#origin" },
      detail: [
        worst
          ? `${counts(best)}. ${counts(worst)}.`
          : `${counts(best)}. No other channel has ${MIN_SAMPLE_FOR_RATE} sign-ups yet.`,
        "Put the next push where it activates.",
      ],
    })
  }

  // Where users exist but money doesn't, only when the zero is surprising.
  const sellable = active.filter((user) => user.plan !== "courtesy")

  for (const country of countBy(sellable, (user) => user.countryCode)) {
    const elsewhere = sellable.filter((user) => user.countryCode !== country.key)
    const inCountry = sellable.filter((user) => user.countryCode === country.key)
    const paidElsewhere = elsewhere.filter(hasEverPaid).length
    const rate = elsewhere.length > 0 ? paidElsewhere / elsewhere.length : 0
    const needed = minSampleForZero(rate)

    if (inCountry.some(hasEverPaid) || country.count < needed) continue

    add("country-no-paid", "info", {
      title: `${countryName(country.key)}, no payments`,
      figure: String(country.count),
      line: "Accounts, and not one payment",
      accounts: inCountry,
      detail: [
        `Elsewhere ${paidElsewhere} of ${elsewhere.length} paid. At that rate a zero is expected below ${needed} accounts.`,
        "It could be the price or the payment method. Worth one look.",
      ],
    })
    break
  }

  const level = (item: Opportunity) => OPPORTUNITY_SEVERITIES.indexOf(item.severity)
  const rank = (item: Opportunity) => OPPORTUNITY_IDS.indexOf(item.id)

  return out.sort((a, b) => level(a) - level(b) || rank(a) - rank(b))
}

/** The rules that could not run, so their silence doesn't read as good news. */
export function notChecked(sources: OpportunitySources): string[] {
  return [
    ...(sources.revenue ? [] : ["failing payments (billing could not be read)"]),
    ...(sources.revenue && sources.wallEvents
      ? []
      : [
          `unpaid checkouts (${sources.revenue ? "PostHog" : "billing"} could not be read)`,
        ]),
  ]
}
