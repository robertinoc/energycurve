import { planCategory, type PlanCategory } from "@/lib/backstage/plan-category"
import { PLAN_LIMITS } from "@/lib/product/plans"

/**
 * AI orderings by month and by plan, and the accounts that use them most.
 *
 * Built from the two records the product already keeps, neither of which was
 * designed for this question, so the honest output is a mix of numbers that
 * are exact, numbers that are only a floor, and gaps that cannot be filled:
 *
 * - `smart_order_runs` (migration 0035) has one row per ordering that reached
 *   the model, with who made it (`claude` or `fallback`). **No `profile_id`**,
 *   on purpose: it can say how many, never whose, and therefore never which
 *   plan.
 * - `feature_usage` (migration 0014) has a counter per account and UTC month,
 *   but only where the plan has a cap. `consumeQuota` returns early when the
 *   limit is `null` — PRO+ — so a PRO+ account never writes a row. It also
 *   stops counting at the cap (`where used < limit`): a burst that slips past
 *   the pre-check is served and not counted. So it is a floor for FREE and PRO,
 *   and silent about PRO+.
 *
 * Pure, so every one of those distinctions can be pinned by a test without a
 * database. The reads live in `services/ai-usage-service.ts`.
 */

/** How far a number can be trusted. Rendered next to every figure. */
export type Precision = "exact" | "lower_bound" | "unknowable"

export type AiUsageReadCause = "not_migrated" | "read_failed"

export type AiUsageRead<T> =
  | { available: true; rows: T[]; truncated: boolean }
  | { available: false; cause: AiUsageReadCause }

/** One `feature_usage` row for `ai_ordering`. */
export interface AiQuotaRow {
  profileId: string
  /** `YYYY-MM-DD`, first day of the UTC month (see `currentPeriodStart`). */
  periodStart: string
  used: number
}

/** One `smart_order_runs` row: when, and who made the order. */
export interface AiRunRow {
  createdAt: string
  source: "claude" | "fallback"
}

/** The account facts the report needs. The email is how the backstage names people. */
export interface AiUsageProfile {
  id: string
  email: string
  plan: string
  planStatus: string | null
}

/** Months shown, newest first. A year covers every price change so far. */
export const AI_USAGE_MONTHS = 12

/** Accounts listed in the top. Ten is a ranking; more would be a directory. */
export const AI_USAGE_TOP = 10

/** Capped plans and their monthly allowance, read from the one source. */
const CAPPED_PLANS = (["free", "pro"] as const).filter(
  (plan) => PLAN_LIMITS[plan].aiOrderingsPerMonth !== null
)

export interface AiUsageMonth {
  /** `YYYY-MM`, UTC. */
  month: string
  /**
   * AI-made orders, every plan together, from `smart_order_runs`. Null when the
   * month predates the table (nothing was recorded) or the read failed.
   */
  aiOrders: number | null
  fallbacks: number | null
  /** True for the month the run record starts in: it covers part of it. */
  runsPartial: boolean
  /**
   * AI orders charged to capped accounts, from `feature_usage`. Null when the
   * read failed. Split by the account's plan **today** — the plan at the time
   * of use is not stored anywhere.
   */
  capped: {
    total: number
    free: number
    pro: number
    /**
     * Rows that cannot belong to today's plan: the account is PRO+ or courtesy
     * now (neither ever writes a row), or used more than today's cap allows. The plan
     * changed since; which one it was then is not recorded.
     */
    planChanged: number
    accounts: number
  } | null
}

export interface AiUsageTopAccount {
  profileId: string
  /** Null if the profile could not be read (it should always exist: the FK cascades). */
  email: string | null
  planToday: PlanCategory
  /** Sum of `used` over every month on record: a floor (see the module note). */
  total: number
  thisMonth: number
  /** Months with at least one counted AI order. */
  months: number
}

export interface AiUsageReport {
  months: AiUsageMonth[]
  top: AiUsageTopAccount[]
  /** Earliest `smart_order_runs` row; null when there is none or it can't be read. */
  runsSince: string | null
  /** Earliest `feature_usage` month; null when there is none or it can't be read. */
  quotaSince: string | null
  runs: { available: true; truncated: boolean } | { available: false; cause: AiUsageReadCause }
  quota: { available: true; truncated: boolean } | { available: false; cause: AiUsageReadCause }
  /** Profiles feed the plan split and the emails; without them both degrade. */
  profilesAvailable: boolean
}

/** `YYYY-MM` of a timestamp in UTC — the same clock `feature_usage` resets on. */
export function utcMonth(iso: string): string | null {
  const date = new Date(iso)

  if (Number.isNaN(date.getTime())) {
    return null
  }

  return date.toISOString().slice(0, 7)
}

/** `YYYY-MM` from a `period_start` date (`YYYY-MM-DD`). */
function periodMonth(periodStart: string): string | null {
  return /^\d{4}-\d{2}/.test(periodStart) ? periodStart.slice(0, 7) : null
}

/** The `count` months ending at `last`, newest first. */
export function monthsBack(last: string, count: number): string[] {
  const [year, month] = last.split("-").map(Number)
  const months: string[] = []

  for (let i = 0; i < count; i += 1) {
    const date = new Date(Date.UTC(year, month - 1 - i, 1))
    months.push(date.toISOString().slice(0, 7))
  }

  return months
}

/** The account's plan category today, by the same rule as the users table. */
export function planToday(
  profile: AiUsageProfile | undefined,
  courtesyList?: string
): PlanCategory {
  return profile ? planCategory(profile, courtesyList) : "free"
}

type Bucket = "free" | "pro" | "planChanged"

/**
 * Which column a `feature_usage` row is attributed to.
 *
 * Today's plan is the only plan on record. A row is attributed to it when it
 * could have been written under it; otherwise it is called what it is — a plan
 * change — instead of being forced into a column it can't belong to.
 */
export function attributeRow(used: number, plan: PlanCategory): Bucket {
  // PRO+ and courtesy have no cap, so neither ever writes a row.
  if (plan === "pro_plus" || plan === "courtesy" || !CAPPED_PLANS.includes(plan)) {
    return "planChanged"
  }

  const cap = PLAN_LIMITS[plan].aiOrderingsPerMonth

  if (cap !== null && used > cap) {
    return "planChanged"
  }

  return plan === "free" ? "free" : "pro"
}

export function buildAiUsageReport(input: {
  quota: AiUsageRead<AiQuotaRow>
  runs: AiUsageRead<AiRunRow>
  profiles: AiUsageRead<AiUsageProfile>
  now?: Date
  /** Raw `COMP_PRO_PLUS_EMAILS`: compared on the server, never in the report. */
  courtesyList?: string
  monthCount?: number
  topCount?: number
}): AiUsageReport {
  const now = input.now ?? new Date()
  const currentMonth = now.toISOString().slice(0, 7)
  const months = monthsBack(currentMonth, input.monthCount ?? AI_USAGE_MONTHS)

  const profiles = new Map<string, AiUsageProfile>()
  if (input.profiles.available) {
    for (const profile of input.profiles.rows) {
      profiles.set(profile.id, profile)
    }
  }

  // Runs, by month.
  const runCounts = new Map<string, { claude: number; fallback: number }>()
  let runsSince: string | null = null

  if (input.runs.available) {
    for (const run of input.runs.rows) {
      const month = utcMonth(run.createdAt)
      if (!month) continue

      const at = new Date(run.createdAt).toISOString()
      if (runsSince === null || at < runsSince) runsSince = at

      const entry = runCounts.get(month) ?? { claude: 0, fallback: 0 }
      if (run.source === "claude") entry.claude += 1
      else entry.fallback += 1
      runCounts.set(month, entry)
    }
  }

  const runsSinceMonth = runsSince?.slice(0, 7) ?? null

  // Quota rows, by month and by account.
  const quotaByMonth = new Map<
    string,
    { free: number; pro: number; planChanged: number; accounts: Set<string> }
  >()
  const byAccount = new Map<string, { total: number; thisMonth: number; months: Set<string> }>()
  let quotaSince: string | null = null

  if (input.quota.available) {
    for (const row of input.quota.rows) {
      const month = periodMonth(row.periodStart)
      if (!month || row.used <= 0) continue

      if (quotaSince === null || month < quotaSince) quotaSince = month

      const plan = planToday(profiles.get(row.profileId), input.courtesyList)
      const bucket = attributeRow(row.used, plan)
      const entry =
        quotaByMonth.get(month) ?? { free: 0, pro: 0, planChanged: 0, accounts: new Set() }
      entry[bucket] += row.used
      entry.accounts.add(row.profileId)
      quotaByMonth.set(month, entry)

      const account =
        byAccount.get(row.profileId) ?? { total: 0, thisMonth: 0, months: new Set() }
      account.total += row.used
      if (month === currentMonth) account.thisMonth += row.used
      account.months.add(month)
      byAccount.set(row.profileId, account)
    }
  }

  const monthRows: AiUsageMonth[] = months.map((month) => {
    // Before the first recorded run there is no record, which is not zero.
    // With no runs at all, every month is unrecorded — the table may have just
    // been created, or nobody has ordered yet; either way zero isn't known.
    const recorded = input.runs.available && runsSinceMonth !== null && month >= runsSinceMonth
    const runs = runCounts.get(month) ?? { claude: 0, fallback: 0 }
    const quota = quotaByMonth.get(month)

    return {
      month,
      aiOrders: recorded ? runs.claude : null,
      fallbacks: recorded ? runs.fallback : null,
      runsPartial: recorded && month === runsSinceMonth,
      capped: input.quota.available
        ? {
            total: quota ? quota.free + quota.pro + quota.planChanged : 0,
            free: quota?.free ?? 0,
            pro: quota?.pro ?? 0,
            planChanged: quota?.planChanged ?? 0,
            accounts: quota?.accounts.size ?? 0,
          }
        : null,
    }
  })

  const top: AiUsageTopAccount[] = [...byAccount.entries()]
    .map(([profileId, account]) => {
      const profile = profiles.get(profileId)

      return {
        profileId,
        email: profile?.email ?? null,
        planToday: planToday(profile, input.courtesyList),
        total: account.total,
        thisMonth: account.thisMonth,
        months: account.months.size,
      }
    })
    .sort(
      (a, b) =>
        b.total - a.total ||
        b.thisMonth - a.thisMonth ||
        (a.email ?? a.profileId).localeCompare(b.email ?? b.profileId)
    )
    .slice(0, input.topCount ?? AI_USAGE_TOP)

  return {
    months: monthRows,
    top,
    runsSince: input.runs.available ? runsSince : null,
    quotaSince: input.quota.available ? quotaSince : null,
    runs: input.runs.available
      ? { available: true, truncated: input.runs.truncated }
      : { available: false, cause: input.runs.cause },
    quota: input.quota.available
      ? { available: true, truncated: input.quota.truncated }
      : { available: false, cause: input.quota.cause },
    profilesAvailable: input.profiles.available,
  }
}

/**
 * What each number on the panel is, in one place so the UI and the doc can't
 * drift: the test pins this table against the panel's markup.
 */
export const AI_USAGE_PRECISION: ReadonlyArray<{
  figure: string
  precision: Precision
  why: string
}> = [
  {
    figure: "AI-made orders and fallbacks per month, all plans together",
    precision: "exact",
    why: "One smart_order_runs row per ordering that reached the model. A failed monitoring write is the only gap, and each one leaves a smart_order.run_record_failed log line. Not recorded before the table existed (the first month is partial). Cancelled runs are not recorded, even when the model finished.",
  },
  {
    figure: "AI orders by FREE and PRO accounts, and each account's count",
    precision: "lower_bound",
    why: "feature_usage stops counting at the cap (a burst past the pre-check is served, not counted) and a failed write is skipped. The split is by today's plan: the plan at the time of use isn't stored.",
  },
  {
    figure: "AI orders by PRO+ and courtesy accounts, per month or per account",
    precision: "unknowable",
    why: "PRO+ has no cap, and a courtesy account is a PRO+ nobody pays for, so neither ever writes feature_usage, and smart_order_runs has no profile. The difference between the two tables is not their count: each side loses rows for its own reasons.",
  },
  {
    figure: "What any account costs in tokens or dollars",
    precision: "unknowable",
    why: "Neither table stores tokens or the model's usage. See docs/proposals/costo-por-cuenta-ia.md — a proposal, not applied.",
  },
]
