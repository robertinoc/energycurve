import { planCategory } from "@/lib/backstage/plan-category"

/**
 * One year of the product, month by month, each number with where it comes from
 * and what it can't say.
 *
 * Three rules hold it together:
 *
 * 1. **A month without a source says "no data", never 0.** The sources started
 *    on different days, so a zero is only printed once the source has a record
 *    at or before that month.
 * 2. **The start of a source is its first record**, not the date its migration
 *    was written: when a migration reached production isn't recorded here, and
 *    an empty table before its first row can be silence as well as a zero.
 * 3. **Aggregates only.** Emails come in to tell courtesy accounts apart and ids
 *    to count people once; neither goes out. The report has counts and text.
 *
 * Months are UTC, whatever the machine's time zone. Pure: the reads live in
 * `services/year-snapshot-service.ts`.
 */

/**
 * The AI was out of credit: the first sighting and the day it came back
 * (docs/conversion-plan.md §7). It started some day between 20 Aug and 12 Sep.
 */
export const AI_OUTAGE = { from: "2026-09-12", to: "2026-11-26" } as const

/** When each thing first existed in the code (migration or commit date). */
export const EXISTS_SINCE = {
  analyses: "2026-07-04",
  smartOrdering: "2026-08-01",
  billingLog: "2026-08-12",
  checkoutEvent: "2026-08-15",
} as const

export type SnapshotRead<T> =
  | { available: true; rows: T[]; truncated: boolean }
  | { available: false }

export interface SnapshotProfile {
  id: string
  email: string
  createdAt: string
  plan: string
  planStatus: string | null
}

/** Something an account left behind: a playlist created, an analysis run. */
export interface SnapshotActivity {
  profileId: string
  at: string
}

export interface SnapshotAllowance {
  /** `YYYY-MM-DD`, first day of the UTC month. */
  periodStart: string
  used: number
}

export interface SnapshotRun {
  at: string
  source: "claude" | "fallback"
}

/** The counts kept for a month that is over (migration 0042). */
export interface SnapshotPlanCounts {
  /** `YYYY-MM`, UTC. */
  month: string
  takenAt: string
  pro: number
  proPlus: number
  courtesy: number
}

/** One month of PostHog's server events. */
export interface SnapshotCheckoutMonth {
  /** `YYYY-MM`, UTC. */
  month: string
  started: number
  accounts: number
  /** Every other server event: proof that PostHog was listening that month. */
  otherServerEvents: number
}

export interface SnapshotInput {
  year: number
  profiles: SnapshotRead<SnapshotProfile>
  playlists: SnapshotRead<SnapshotActivity>
  analyses: SnapshotRead<SnapshotActivity>
  /** `checkout.session.completed` rows that still have an account. */
  payments: SnapshotRead<SnapshotActivity>
  /** First row of the billing log, of any type: from then on, it was listening. */
  billingLogSince: string | null
  allowance: SnapshotRead<SnapshotAllowance>
  runs: SnapshotRead<SnapshotRun>
  /** Null when PostHog reporting isn't configured or the query failed. */
  checkouts: SnapshotCheckoutMonth[] | null
  planCounts: SnapshotRead<SnapshotPlanCounts>
  /** Raw `COMP_PRO_PLUS_EMAILS`: compared here, never in the report. */
  courtesyList?: string
  now?: Date
}

export type SnapshotCell =
  | {
      kind: "value"
      value: number
      /** The real number is this or more. */
      atLeast: boolean
      /** The source, or the month itself, covers only part of the month. */
      partial: boolean
      note: string | null
    }
  | { kind: "no_data"; note: string }

export type SnapshotMetricId =
  | "signups"
  | "created"
  | "analysed"
  | "came_back"
  | "checkouts_started"
  | "first_payments"
  | "paying_pro"
  | "paying_pro_plus"
  | "courtesy"
  | "ai_orderings"
  | "ai_fallbacks"

export interface SnapshotMetric {
  id: SnapshotMetricId
  label: string
  /** Exactly what is counted. */
  definition: string
  source: string
  /** Since when the source can exist at all. */
  since: string
  limit: string
}

const PLAN_COUNTS_SOURCE =
  "Supabase: profiles.plan and plan_status for the current month, monthly_plan_counts for the ones that are over"
const PLAN_COUNTS_SINCE =
  "The first monthly count kept (migration 0042). Before it, only the current month is known"

const DELETIONS =
  "Deleting an account or a set deletes its rows, so a past month can only go down."

/** The one place that says what each row is: screen, CSV and tests read it. */
export const SNAPSHOT_METRICS: readonly SnapshotMetric[] = [
  {
    id: "signups",
    label: "Sign-ups",
    definition: "Accounts created in the month.",
    source: "Supabase, profiles.created_at",
    since: "14 Apr 2026, the first schema",
    limit: `${DELETIONS} Gifted, admin and test accounts are included.`,
  },
  {
    id: "created",
    label: "Created something",
    definition:
      "Accounts with at least one playlist created in the month, whenever they signed up. Not a share of that month's sign-ups.",
    source: "Supabase, playlists.created_at",
    since: "14 Apr 2026, the first schema",
    limit: `${DELETIONS} Opening the example set creates nothing and isn't here.`,
  },
  {
    id: "analysed",
    label: "Analysed",
    definition:
      "Accounts with at least one analysis recorded in the month, whenever they signed up.",
    source: "Supabase, analyses.created_at",
    since: "4 Jul 2026, migration 0003. Earlier analyses ran and were not stored",
    limit: `${DELETIONS} Reopening an unchanged set records nothing; reopening it after an engine update does.`,
  },
  {
    id: "came_back",
    label: "Came back and did something",
    definition:
      "Accounts that created a playlist or recorded an analysis in the month, on a UTC day after the day they signed up.",
    source: "Supabase, playlists.created_at and analyses.created_at against profiles.created_at",
    since: "14 Apr 2026 for playlists, 4 Jul 2026 for analyses",
    limit:
      "Not visits: someone who came back only to look isn't counted. Visits by month don't exist: profiles.last_seen_at (6 Oct 2026) keeps only the latest one. " +
      DELETIONS,
  },
  {
    id: "checkouts_started",
    label: "Checkouts started",
    definition:
      "Stripe checkout pages opened from the app. The same account opening it twice counts twice.",
    source: "PostHog, server event checkout_started",
    since: "15 Aug 2026, when the event was added",
    limit:
      "Sent by the server without waiting for the analytics consent, so it covers everyone, tests included. A failed send is lost. PostHog keeps one year.",
  },
  {
    id: "first_payments",
    label: "Paid for the first time",
    definition:
      "Accounts whose first completed checkout falls in the month, both plans together. Gifted accounts left out.",
    source: "Supabase, billing_events of type checkout.session.completed",
    since: "12 Aug 2026, migration 0012",
    limit:
      "Which plan it was isn't kept past 90 days, so it can't be split. A deleted account loses its link to the payment and drops out. It says who started paying, not who still pays.",
  },
  {
    id: "paying_pro",
    label: "Paying PRO",
    definition:
      "Accounts entitled to PRO through Stripe: today for the current month, on the day of the last count for one that is over.",
    source: PLAN_COUNTS_SOURCE,
    since: PLAN_COUNTS_SINCE,
    limit:
      "A month without a count can't be rebuilt. Includes a failed payment Stripe is still retrying.",
  },
  {
    id: "paying_pro_plus",
    label: "Paying PRO+",
    definition:
      "Accounts entitled to PRO+ through Stripe: today for the current month, on the day of the last count for one that is over. Gifted accounts left out.",
    source: PLAN_COUNTS_SOURCE,
    since: PLAN_COUNTS_SINCE,
    limit:
      "A month without a count can't be rebuilt. Includes a failed payment Stripe is still retrying.",
  },
  {
    id: "courtesy",
    label: "Gifted",
    definition:
      "Accounts with PRO+ without paying: today for the current month, on the day of the last count for one that is over. They are in the activity rows above, never in the paying ones.",
    source:
      "The courtesy list in the environment, matched against the accounts; monthly_plan_counts for the months that are over",
    since: PLAN_COUNTS_SINCE,
    limit:
      "The list has no dates, so a month without a count can't be rebuilt. A listed account that also pays counts here, because that is how the app resolves its plan.",
  },
  {
    id: "ai_orderings",
    label: "AI orderings",
    definition: "Smart orderings the AI made, every plan together.",
    source:
      "Supabase, smart_order_runs. Before its first row, the monthly allowance counter (feature_usage)",
    since: "26 Nov 2026 in production, migration 0035. The counter, 14 Aug 2026",
    limit:
      "The AI was down from at least 12 Sep to 26 Nov 2026. The counter only adds up orders the AI delivered to FREE and PRO accounts: it is a floor, neither the total nor the demand. Cancelled orderings aren't recorded, and no run says whose it was, so gifted ones can't be taken out.",
  },
  {
    id: "ai_fallbacks",
    label: "Orderings that fell back",
    definition:
      "Smart orderings that asked the AI and ended up made by the built-in method.",
    source: "Supabase, smart_order_runs",
    since: "26 Nov 2026 in production, migration 0035",
    limit:
      "Nothing recorded a fallback before that, including the weeks the AI was down.",
  },
]

export interface SnapshotRow extends SnapshotMetric {
  /** One per month of the year, January first. */
  cells: SnapshotCell[]
  /**
   * The whole year on record. Accounts are counted once, so for the rows that
   * count accounts it is not the sum of the months. Null where a yearly figure
   * would mean nothing (how many paid at a given moment).
   */
  onRecord: number | null
  /** First record the source holds, `YYYY-MM-DD`; null when it has none. */
  firstRecord: string | null
}

export interface YearSnapshot {
  year: number
  /** False when the monthly counts can't be read, so months are being lost. */
  planCountsReadable: boolean
  /** `YYYY-MM`, January first. */
  months: string[]
  /** `YYYY-MM-DD` UTC, the day this was read. */
  asOf: string
  /** The month still running, or null once the year is over. */
  currentMonth: string | null
  rows: SnapshotRow[]
}

export function snapshotMonths(year: number): string[] {
  return Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`)
}

/** `YYYY-MM-DD` in UTC, or null for something that isn't a date. */
function utcDay(iso: string): string | null {
  const date = new Date(iso)

  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10)
}

/** "2027-02" → "2027-02-28". */
function lastDayOf(month: string): string {
  return new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0))
    .toISOString()
    .slice(0, 10)
}

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

/** "2026-12" → "Dec". */
export function monthName(month: string): string {
  return MONTH_NAMES[Number(month.slice(5, 7)) - 1] ?? month
}

/** "2026-08-14" → "14 Aug 2026". By hand, so no time zone can move the day. */
export function dayLabel(day: string): string {
  return `${Number(day.slice(8, 10))} ${monthName(day)} ${day.slice(0, 4)}`
}

/** Consecutive months with the same note, told once: "Jan to Jul: …". */
export function groupedNotes(row: SnapshotRow, months: string[]): string[] {
  const groups: Array<{ from: string; to: string; text: string }> = []

  row.cells.forEach((cell, index) => {
    const month = months[index]!
    const text = cell.kind === "no_data" ? `no data. ${cell.note}` : cell.note

    if (!text) return

    const last = groups[groups.length - 1]

    if (last && last.text === text && months.indexOf(last.to) === index - 1) {
      last.to = month
    } else {
      groups.push({ from: month, to: month, text })
    }
  })

  return groups.map(({ from, to, text }) =>
    from === to ? `${monthName(from)}: ${text}` : `${monthName(from)} to ${monthName(to)}: ${text}`
  )
}

const READ_FAILED = "The read failed, so this is unknown, not zero."

export function buildYearSnapshot(input: SnapshotInput): YearSnapshot {
  const now = input.now ?? new Date()
  const asOf = now.toISOString().slice(0, 10)
  const months = snapshotMonths(input.year)
  const thisMonth = asOf.slice(0, 7)
  const inYear = (day: string) => day.startsWith(`${input.year}-`)
  const inProgress = `Month in progress: up to ${dayLabel(asOf)}.`

  const join = (...notes: Array<string | null | false>) =>
    notes.filter(Boolean).join(" ") || null

  /** The cells of a source that starts at `since` and holds `countOf(month)`. */
  function series(
    read: { available: boolean; truncated?: boolean },
    since: string | null,
    countOf: (month: string) => number,
    options: {
      /** Said in the months before the source's first record. */
      before?: (month: string) => string | null
      /** The number is a floor in this month; the text says why. */
      floor?: (month: string) => string | null
      note?: (month: string) => string | null
    } = {}
  ): SnapshotCell[] {
    return months.map((month) => {
      if (month > thisMonth) {
        return { kind: "no_data", note: "The month hasn't started." }
      }

      if (!read.available) {
        return { kind: "no_data", note: READ_FAILED }
      }

      if (since === null || month < since.slice(0, 7)) {
        return {
          kind: "no_data",
          note:
            options.before?.(month) ??
            (since === null ? "Nothing recorded yet." : `First record: ${dayLabel(since)}.`),
        }
      }

      const floor = options.floor?.(month) ?? null
      const startsMidMonth = month === since.slice(0, 7) && !since.endsWith("-01")

      return {
        kind: "value",
        value: countOf(month),
        atLeast: floor !== null || read.truncated === true,
        partial: startsMidMonth || month === thisMonth,
        note: join(
          startsMidMonth && `From ${dayLabel(since)}, the first record.`,
          floor,
          options.note?.(month) ?? null,
          read.truncated === true && "The read hit its row ceiling.",
          month === thisMonth && inProgress
        ),
      }
    })
  }

  /** Distinct accounts per month, from (account, day) pairs. */
  function accountsByMonth(pairs: Array<{ profileId: string; day: string }>) {
    const byMonth = new Map<string, Set<string>>()
    const all = new Set<string>()

    for (const { profileId, day } of pairs) {
      if (!inYear(day)) continue

      const month = day.slice(0, 7)
      const accounts = byMonth.get(month) ?? new Set<string>()
      accounts.add(profileId)
      byMonth.set(month, accounts)
      all.add(profileId)
    }

    return { countOf: (month: string) => byMonth.get(month)?.size ?? 0, total: all.size }
  }

  function days(read: SnapshotRead<SnapshotActivity>) {
    return read.available
      ? read.rows.flatMap(({ profileId, at }) => {
          const day = utcDay(at)
          return day ? [{ profileId, day }] : []
        })
      : []
  }

  const earliest = (values: string[]) =>
    values.reduce<string | null>((min, value) => (min === null || value < min ? value : min), null)

  // Accounts.
  const profiles = input.profiles.available ? input.profiles.rows : []
  const signupDay = new Map<string, string>()
  const category = new Map<string, ReturnType<typeof planCategory>>()

  for (const profile of profiles) {
    const day = utcDay(profile.createdAt)
    if (day) signupDay.set(profile.id, day)
    category.set(profile.id, planCategory(profile, input.courtesyList))
  }

  const signupsSince = earliest([...signupDay.values()])
  const signups = accountsByMonth(
    [...signupDay.entries()].map(([profileId, day]) => ({ profileId, day }))
  )

  // Playlists and analyses.
  const playlistDays = days(input.playlists)
  const analysisDays = days(input.analyses)
  const playlistsSince = earliest(playlistDays.map(({ day }) => day))
  const analysesSince = earliest(analysisDays.map(({ day }) => day))
  const created = accountsByMonth(playlistDays)
  const analysed = accountsByMonth(analysisDays)

  // Came back: activity on a later day than the sign-up.
  const cameBackRead = {
    available: input.profiles.available && input.playlists.available && input.analyses.available,
    truncated:
      (input.profiles.available && input.profiles.truncated) ||
      (input.playlists.available && input.playlists.truncated) ||
      (input.analyses.available && input.analyses.truncated),
  }
  const cameBack = accountsByMonth(
    [...playlistDays, ...analysisDays].filter(({ profileId, day }) => {
      const joined = signupDay.get(profileId)
      return joined !== undefined && day > joined
    })
  )
  const cameBackSince = earliest(
    [playlistsSince, analysesSince].filter((day): day is string => day !== null)
  )

  // First payment per account. Gifted accounts and accounts we can't
  // classify (the profiles read failed) are not "paying".
  const firstPayment = new Map<string, string>()
  for (const { profileId, day } of days(input.payments)) {
    const kind = category.get(profileId)
    if (kind === undefined || kind === "courtesy") continue

    const previous = firstPayment.get(profileId)
    if (!previous || day < previous) firstPayment.set(profileId, day)
  }
  const payments = accountsByMonth(
    [...firstPayment.entries()].map(([profileId, day]) => ({ profileId, day }))
  )
  const billingSince = input.billingLogSince ? utcDay(input.billingLogSince) : null

  // AI orderings.
  const runs = input.runs.available
    ? input.runs.rows.flatMap((run) => {
        const day = utcDay(run.at)
        return day ? [{ day, source: run.source }] : []
      })
    : []
  const runsSince = earliest(runs.map(({ day }) => day))
  const runsIn = (month: string, source: SnapshotRun["source"]) =>
    runs.filter((run) => run.source === source && run.day.startsWith(month)).length
  const allowanceIn = (month: string) =>
    input.allowance.available
      ? input.allowance.rows
          .filter((row) => row.periodStart.startsWith(month))
          .reduce((sum, row) => sum + row.used, 0)
      : 0
  const outage = (month: string) =>
    month >= AI_OUTAGE.from.slice(0, 7) && month <= AI_OUTAGE.to.slice(0, 7)
      ? `The AI was down from at least ${dayLabel(AI_OUTAGE.from)} to ${dayLabel(AI_OUTAGE.to)}: this isn't lack of demand.`
      : null

  const aiCells = series(input.runs, runsSince, (month) => runsIn(month, "claude"), {
    note: outage,
  }).map((cell, index): SnapshotCell => {
    const month = months[index]!

    // Only a month the run log doesn't cover falls back to the counter.
    if (cell.kind === "value" || month > thisMonth) return cell

    if (month < EXISTS_SINCE.smartOrdering.slice(0, 7)) {
      return {
        kind: "no_data",
        note: `Smart ordering shipped on ${dayLabel(EXISTS_SINCE.smartOrdering)}.`,
      }
    }

    const counted = allowanceIn(month)

    return counted > 0
      ? {
          kind: "value",
          value: counted,
          atLeast: true,
          partial: month === thisMonth,
          note: join(
            "From the allowance counter: only orders the AI delivered to FREE and PRO accounts.",
            outage(month),
            month === thisMonth && inProgress
          ),
        }
      : {
          kind: "no_data",
          note: !input.runs.available
            ? READ_FAILED
            : `Runs weren't recorded, and the allowance counter ${
                input.allowance.available
                  ? "has nothing, which is also what it holds when the AI serves nobody"
                  : "couldn't be read"
              }.${outage(month) ? ` ${outage(month)}` : ""}`,
        }
  })

  // Checkouts: PostHog.
  const checkouts = new Map((input.checkouts ?? []).map((row) => [row.month, row]))
  const checkoutEventMonth = EXISTS_SINCE.checkoutEvent.slice(0, 7)
  const checkoutCells = months.map((month): SnapshotCell => {
    if (month > thisMonth) return { kind: "no_data", note: "The month hasn't started." }

    if (month < checkoutEventMonth) {
      return {
        kind: "no_data",
        note: `The event exists since ${dayLabel(EXISTS_SINCE.checkoutEvent)}.`,
      }
    }

    if (input.checkouts === null) {
      return {
        kind: "no_data",
        note: "PostHog reporting isn't configured here, or it didn't answer.",
      }
    }

    const row = checkouts.get(month)

    if (!row || (row.started === 0 && row.otherServerEvents === 0)) {
      return {
        kind: "no_data",
        note: "PostHog holds no server event of any kind for this month, so a zero can't be told from a gap.",
      }
    }

    return {
      kind: "value",
      value: row.started,
      atLeast: false,
      partial: month === checkoutEventMonth || month === thisMonth,
      note: join(
        month === checkoutEventMonth && `From ${dayLabel(EXISTS_SINCE.checkoutEvent)}, when the event was added.`,
        row.started > 0 && `By ${row.accounts} ${row.accounts === 1 ? "account" : "accounts"}.`,
        month === thisMonth && inProgress
      ),
    }
  })

  const kept = new Map(
    (input.planCounts.available ? input.planCounts.rows : []).map((row) => [row.month, row])
  )

  /** Live for the month today is in; the kept count for one that is over. */
  function plans(kind: "pro" | "pro_plus" | "courtesy"): SnapshotCell[] {
    return months.map((month) => {
      if (month > thisMonth) return { kind: "no_data", note: "The month hasn't started." }

      if (month === thisMonth) {
        return input.profiles.available
          ? {
              kind: "value",
              value: [...category.values()].filter((value) => value === kind).length,
              atLeast: input.profiles.truncated,
              partial: false,
              note: `As of ${dayLabel(asOf)}.`,
            }
          : { kind: "no_data", note: READ_FAILED }
      }

      const count = kept.get(month)
      const takenOn = count ? utcDay(count.takenAt) : null

      if (!count || !takenOn) {
        return {
          kind: "no_data",
          note: input.planCounts.available
            ? "No count was kept for this month."
            : "The monthly counts couldn't be read.",
        }
      }

      return {
        kind: "value",
        value: { pro: count.pro, pro_plus: count.proPlus, courtesy: count.courtesy }[kind],
        atLeast: false,
        // The daily run missed the end of the month: say from which day it is.
        partial: takenOn < lastDayOf(month),
        note: `As of ${dayLabel(takenOn)}.`,
      }
    })
  }

  const planCountsSince = earliest(
    [...kept.values()].flatMap((row) => utcDay(row.takenAt) ?? [])
  )

  const paymentsRead = {
    available: input.payments.available && input.profiles.available,
    truncated:
      (input.payments.available && input.payments.truncated) ||
      (input.profiles.available && input.profiles.truncated),
  }

  const data: Record<
    SnapshotMetricId,
    { cells: SnapshotCell[]; onRecord: number | null; firstRecord: string | null }
  > = {
    signups: {
      cells: series(input.profiles, signupsSince, signups.countOf),
      onRecord: signups.total,
      firstRecord: signupsSince,
    },
    created: {
      cells: series(input.playlists, playlistsSince, created.countOf),
      onRecord: created.total,
      firstRecord: playlistsSince,
    },
    analysed: {
      cells: series(input.analyses, analysesSince, analysed.countOf, {
        before: (month) =>
          month < EXISTS_SINCE.analyses.slice(0, 7)
            ? `Analyses are stored since ${dayLabel(EXISTS_SINCE.analyses)}.`
            : null,
      }),
      onRecord: analysed.total,
      firstRecord: analysesSince,
    },
    came_back: {
      cells: series(cameBackRead, cameBackSince, cameBack.countOf, {
        floor: (month) =>
          analysesSince === null || month <= analysesSince.slice(0, 7)
            ? "Only playlists count until the first stored analysis."
            : null,
      }),
      onRecord: cameBack.total,
      firstRecord: cameBackSince,
    },
    checkouts_started: {
      cells: checkoutCells,
      onRecord: (input.checkouts ?? [])
        .filter((row) => months.includes(row.month))
        .reduce((sum, row) => sum + row.started, 0),
      firstRecord: null,
    },
    first_payments: {
      cells: series(paymentsRead, billingSince, payments.countOf, {
        before: (month) =>
          month < EXISTS_SINCE.billingLog.slice(0, 7)
            ? `Paid plans exist since ${dayLabel(EXISTS_SINCE.billingLog)}.`
            : null,
      }),
      onRecord: payments.total,
      firstRecord: billingSince,
    },
    paying_pro: { cells: plans("pro"), onRecord: null, firstRecord: planCountsSince },
    paying_pro_plus: { cells: plans("pro_plus"), onRecord: null, firstRecord: planCountsSince },
    courtesy: { cells: plans("courtesy"), onRecord: null, firstRecord: planCountsSince },
    ai_orderings: {
      cells: aiCells,
      onRecord: aiCells.reduce((sum, cell) => sum + (cell.kind === "value" ? cell.value : 0), 0),
      firstRecord: runsSince,
    },
    ai_fallbacks: {
      cells: series(input.runs, runsSince, (month) => runsIn(month, "fallback"), {
        before: (month) =>
          month < EXISTS_SINCE.smartOrdering.slice(0, 7)
            ? `Smart ordering shipped on ${dayLabel(EXISTS_SINCE.smartOrdering)}.`
            : `Fallbacks weren't recorded.${outage(month) ? ` ${outage(month)}` : ""}`,
        note: outage,
      }),
      onRecord: runs.filter((run) => run.source === "fallback" && inYear(run.day)).length,
      firstRecord: runsSince,
    },
  }

  return {
    year: input.year,
    planCountsReadable: input.planCounts.available,
    months,
    asOf,
    currentMonth: months.includes(thisMonth) ? thisMonth : null,
    rows: SNAPSHOT_METRICS.map((metric) => {
      const { cells, onRecord, firstRecord } = data[metric.id]

      return {
        ...metric,
        cells,
        // No month with a number means no yearly number either: "0 on record"
        // next to twelve "no data" would be the zero this file exists to avoid.
        onRecord: cells.some((cell) => cell.kind === "value") ? onRecord : null,
        firstRecord,
      }
    }),
  }
}

export type YearCardId =
  | "signups"
  | "created"
  | "analysed"
  | "first_payments"
  | "paying"
  | "ai_orderings"

/** One total of the year and its months: what the cards on top show. */
export interface YearCard {
  id: YearCardId
  label: string
  /** Null = no data, never zero. */
  total: number | null
  atLeast: boolean
  /** One line under the number. */
  sub: string
  /** January first; null where there is no data. */
  months: Array<number | null>
}

export function yearCards(snapshot: YearSnapshot): YearCard[] {
  const row = (id: SnapshotMetricId) => snapshot.rows.find((item) => item.id === id)!
  const valueOf = (cell: SnapshotCell) => (cell.kind === "value" ? cell.value : null)

  const ofYear = (id: Exclude<YearCardId, "paying">, sub: string): YearCard => {
    const { label, cells, onRecord } = row(id)

    return {
      id,
      label,
      total: onRecord,
      atLeast: cells.some((cell) => cell.kind === "value" && cell.atLeast),
      sub,
      months: cells.map(valueOf),
    }
  }

  const [pro, proPlus] = [row("paying_pro").cells, row("paying_pro_plus").cells]
  const paying = pro.map((cell, index) => {
    const other = proPlus[index]!
    return cell.kind === "value" && other.kind === "value" ? cell.value + other.value : null
  })
  const over = snapshot.currentMonth === null && snapshot.asOf.slice(0, 4) > String(snapshot.year)
  // The month that answers «how many pay»: this one, or the last of a year that is over.
  const at = snapshot.currentMonth ? snapshot.months.indexOf(snapshot.currentMonth) : 11

  return [
    ofYear("signups", "accounts created"),
    ofYear("created", "accounts with a new set"),
    ofYear("analysed", "accounts with an analysis"),
    ofYear("first_payments", "accounts, gifts left out"),
    {
      id: "paying",
      label: over ? "Paying at year end" : "Paying today",
      total: paying[at] ?? null,
      atLeast: false,
      sub:
        paying[at] === null
          ? "no count for that month"
          : `${valueOf(pro[at]!)} PRO · ${valueOf(proPlus[at]!)} PRO+`,
      months: paying,
    },
    ofYear("ai_orderings", "orders made by the AI"),
  ]
}

/** What a cell reads, on screen and in the CSV. */
export function cellText(cell: SnapshotCell): string {
  if (cell.kind === "no_data") return "no data"

  return cell.atLeast ? `at least ${cell.value}` : String(cell.value)
}

function csvCell(value: string | number): string {
  return `"${String(value).replace(/"/g, '""')}"`
}

/** One line per metric, one column per month, and the fine print next to it. */
export function buildSnapshotCsv(snapshot: YearSnapshot): string {
  const header = [
    "metric",
    ...snapshot.months,
    `${snapshot.year} on record`,
    "what it counts",
    "source",
    "since when",
    "limit",
    "notes by month",
    "read on (UTC)",
  ]

  const lines = snapshot.rows.map((row) => [
    row.label,
    ...row.cells.map(cellText),
    row.onRecord === null ? "" : row.onRecord,
    row.definition,
    row.source,
    row.firstRecord ? `${row.since}. First record: ${dayLabel(row.firstRecord)}` : row.since,
    row.limit,
    groupedNotes(row, snapshot.months).join(" | "),
    snapshot.asOf,
  ])

  return [header, ...lines].map((line) => line.map(csvCell).join(",")).join("\n")
}
