import { AlertTriangle, Info } from "lucide-react"

import {
  AI_USAGE_PRECISION,
  type AiUsageMonth,
  type AiUsageReport,
  type Precision,
} from "@/lib/backstage/ai-usage"
import { PLAN_CATEGORY_LABELS } from "@/lib/backstage/plan-category"

/**
 * AI orderings by month and plan, and the accounts that use them most.
 *
 * Every figure carries how far it can be trusted, because the two records it
 * reads were built for other jobs: `smart_order_runs` knows how many but never
 * whose, and `feature_usage` knows whose but only below a cap. The panel says
 * "can't know" where that is the answer, instead of a zero or a subtraction
 * that would look like a PRO+ count.
 *
 * Server component, no state: everything comes from `buildAiUsageReport`.
 */

const PRECISION_LABEL: Record<Precision, string> = {
  exact: "exact",
  lower_bound: "at least",
  unknowable: "can't know",
}

const PRECISION_CLASS: Record<Precision, string> = {
  exact: "border-[rgba(74,222,128,0.3)] text-[#4ADE80]",
  lower_bound: "border-ec-amber/35 text-ec-amber",
  unknowable: "border-ec-border text-ec-text-dim",
}

/** Months shown unfolded; the rest of the year sits in a <details>. */
const OPEN_MONTHS = 3

function PrecisionTag({ precision }: { precision: Precision }) {
  return (
    <span
      className={`inline-block rounded-full border px-2 py-px font-mono text-[10px] font-bold uppercase tracking-[0.08em] ${PRECISION_CLASS[precision]}`}
    >
      {PRECISION_LABEL[precision]}
    </span>
  )
}

/** "2026-12" → "Dec 2026", in UTC so the label is the month the counter used. */
function monthLabel(month: string): string {
  const [year, index] = month.split("-").map(Number)
  return new Date(Date.UTC(year, index - 1, 1)).toLocaleDateString("en-GB", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  })
}

function dateLabel(iso: string): string {
  return `${iso.slice(0, 10)} UTC`
}

function count(value: number | null): string {
  return value === null ? "—" : String(value)
}

function ReadProblem({ what, cause }: { what: string; cause: "not_migrated" | "read_failed" }) {
  return (
    <p className="flex items-start gap-2 rounded-xl border border-ec-amber/35 bg-ec-amber/[0.06] p-3 text-[13px] text-ec-text-muted">
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-ec-amber" aria-hidden />
      <span>
        {cause === "not_migrated"
          ? `${what}: the table doesn't exist in this environment (migration not run).`
          : `${what}: the read failed (see the backstage.ai_usage_read_failed log).`}{" "}
        Its columns show «—»: not zero, unknown.
      </span>
    </p>
  )
}

/** One month as a labelled list: the same markup reads as a row on desktop. */
function MonthRow({ row }: { row: AiUsageMonth }) {
  const cells: Array<{ label: string; value: string; note?: string; precision: Precision }> = [
    {
      label: "AI-made · all plans",
      value: count(row.aiOrders),
      note: row.aiOrders === null ? "not recorded" : row.runsPartial ? "partial month" : undefined,
      precision: row.aiOrders === null ? "unknowable" : "exact",
    },
    {
      label: "Fell back",
      value: count(row.fallbacks),
      precision: row.fallbacks === null ? "unknowable" : "exact",
    },
    {
      label: "Free",
      value: count(row.capped?.free ?? null),
      precision: row.capped ? "lower_bound" : "unknowable",
    },
    {
      label: "PRO",
      value: count(row.capped?.pro ?? null),
      precision: row.capped ? "lower_bound" : "unknowable",
    },
    {
      label: "Plan changed",
      value: count(row.capped?.planChanged ?? null),
      precision: row.capped ? "lower_bound" : "unknowable",
    },
    { label: "PRO+ · courtesy", value: "—", note: "no record", precision: "unknowable" },
  ]

  return (
    <li className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-ec-border py-3 first:border-t-0 sm:grid-cols-[6.5rem_repeat(6,minmax(0,1fr))] sm:items-baseline sm:gap-y-0">
      <p className="col-span-2 font-heading text-sm font-bold text-ec-text sm:col-span-1">
        {monthLabel(row.month)}
        {row.capped && row.capped.accounts > 0 ? (
          <span className="block font-mono text-[10.5px] font-normal text-ec-text-dim">
            {row.capped.accounts} capped account{row.capped.accounts === 1 ? "" : "s"}
          </span>
        ) : null}
      </p>
      {cells.map((cell) => (
        <div key={cell.label} className="min-w-0">
          {/* On a phone the column headers are hidden, so each cell carries
              its own label and how far it can be trusted. */}
          <p className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-ec-text-dim sm:sr-only">
            {cell.label}
            <span className="sm:hidden">
              <PrecisionTag precision={cell.precision} />
            </span>
          </p>
          <p className="font-mono text-[15px] font-bold text-ec-text" data-precision={cell.precision}>
            {cell.value}
          </p>
          {cell.note ? (
            <p className="font-mono text-[10px] text-ec-text-dim">{cell.note}</p>
          ) : null}
        </div>
      ))}
    </li>
  )
}

function MonthTable({ report }: { report: AiUsageReport }) {
  const headers: Array<{ label: string; precision: Precision }> = [
    { label: "AI-made · all plans", precision: "exact" },
    { label: "Fell back", precision: "exact" },
    { label: "Free", precision: "lower_bound" },
    { label: "PRO", precision: "lower_bound" },
    { label: "Plan changed", precision: "lower_bound" },
    { label: "PRO+ · courtesy", precision: "unknowable" },
  ]

  return (
    <section
      aria-labelledby="ai-usage-months-title"
      className="space-y-3 rounded-[20px] border border-ec-border bg-ec-surface/80 p-4 sm:p-5"
    >
      <h2
        id="ai-usage-months-title"
        className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-ec-cyan"
      >
        AI orderings by month and plan
      </h2>
      <p className="text-[13px] text-ec-text-muted">
        UTC months, the clock the monthly allowance resets on. «AI-made» counts
        every plan together; Free and PRO are the AI orders charged to capped
        accounts, attributed to each account&apos;s plan <strong>today</strong>.
        «Plan changed» is a row today&apos;s plan couldn&apos;t have written (the
        account is PRO+ or courtesy now, or used more than its current cap).
      </p>
      {!report.runs.available ? (
        <ReadProblem what="smart_order_runs" cause={report.runs.cause} />
      ) : null}
      {!report.quota.available ? (
        <ReadProblem what="feature_usage" cause={report.quota.cause} />
      ) : null}
      {!report.profilesAvailable ? (
        <p className="text-[12px] text-ec-amber">
          Profiles couldn&apos;t be read: every capped row is attributed to Free and
          the top lists ids, not addresses.
        </p>
      ) : null}
      <div
        aria-hidden
        className="hidden grid-cols-[6.5rem_repeat(6,minmax(0,1fr))] gap-x-4 border-b border-ec-border pb-2 sm:grid"
      >
        <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ec-text-dim">
          Month
        </span>
        {headers.map((header) => (
          <span key={header.label} className="space-y-1">
            <span className="block font-mono text-[10px] uppercase tracking-[0.1em] text-ec-text-dim">
              {header.label}
            </span>
            <PrecisionTag precision={header.precision} />
          </span>
        ))}
      </div>
      <ul aria-label="Recent months">
        {report.months.slice(0, OPEN_MONTHS).map((row) => (
          <MonthRow key={row.month} row={row} />
        ))}
      </ul>
      {/* Native <details>: the older months are in the HTML, just folded, so a
          phone doesn't scroll through a year of cards to reach the top list. */}
      {report.months.length > OPEN_MONTHS ? (
        <details className="group">
          <summary className="cursor-pointer font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-ec-cyan">
            Earlier months ({report.months.length - OPEN_MONTHS})
          </summary>
          <ul aria-label="Earlier months" className="mt-2">
            {report.months.slice(OPEN_MONTHS).map((row) => (
              <MonthRow key={row.month} row={row} />
            ))}
          </ul>
        </details>
      ) : null}
      <p className="font-mono text-[11px] text-ec-text-dim">
        {report.runsSince
          ? `Run record since ${dateLabel(report.runsSince)} (migration 0035). Earlier months: not recorded.`
          : report.runs.available
            ? "The run record is empty: no month can be counted yet."
            : null}
        {report.quotaSince ? ` · First month with a counted allowance: ${report.quotaSince}.` : ""}
        {(report.runs.available && report.runs.truncated) ||
        (report.quota.available && report.quota.truncated)
          ? " · A read hit the 50,000-row ceiling: totals are partial."
          : ""}
      </p>
    </section>
  )
}

function TopAccounts({ report }: { report: AiUsageReport }) {
  return (
    <section
      aria-labelledby="ai-usage-top-title"
      className="space-y-3 rounded-[20px] border border-[rgba(34,211,238,0.25)] bg-[linear-gradient(160deg,rgba(34,211,238,0.12)_0%,rgba(34,211,238,0.03)_100%)] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h2
          id="ai-usage-top-title"
          className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-ec-cyan"
        >
          Accounts that use it most
        </h2>
        <PrecisionTag precision="lower_bound" />
      </div>
      <p className="text-[13px] text-ec-text-muted">
        Capped accounts only, ranked by AI orders counted since the counter
        started. <strong>PRO+ and courtesy accounts are not counted</strong>: they have no
        cap, and nothing counts them per account — so the heaviest users may
        well be missing from this list. One shows up here only with orders from
        before it was PRO+ or courtesy.
      </p>
      {!report.quota.available ? (
        <ReadProblem what="feature_usage" cause={report.quota.cause} />
      ) : report.top.length === 0 ? (
        <p className="rounded-xl border border-dashed border-white/10 p-4 text-[13px] text-ec-text-dim">
          No capped account has a counted AI order yet.
        </p>
      ) : (
        <ol className="space-y-2.5">
          {report.top.map((account, index) => (
            <li
              key={account.profileId}
              className="flex flex-col gap-1 text-[13px] sm:flex-row sm:items-center sm:justify-between sm:gap-3"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <span className="w-5 shrink-0 text-right font-mono text-[11px] text-ec-text-dim">
                  {index + 1}
                </span>
                <span className="min-w-0 truncate text-ec-text">
                  {account.email ?? account.profileId}
                </span>
              </span>
              <span className="flex shrink-0 flex-wrap items-baseline gap-x-3 gap-y-0.5 pl-7 font-mono text-[11.5px] text-ec-text-muted sm:pl-0">
                <span>
                  <strong className="text-ec-text">{account.total}</strong> counted
                </span>
                <span>{account.thisMonth} this month</span>
                <span>
                  {account.months} month{account.months === 1 ? "" : "s"}
                </span>
                <span className="text-ec-violet">{PLAN_CATEGORY_LABELS[account.planToday]} today</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

function Limits() {
  return (
    <section
      aria-labelledby="ai-usage-limits-title"
      className="space-y-3 rounded-[20px] border border-ec-border bg-ec-surface/80 p-4 sm:p-5"
    >
      <h2
        id="ai-usage-limits-title"
        className="flex items-center gap-2 font-heading text-sm font-bold text-ec-text"
      >
        <Info className="size-4 shrink-0 text-ec-cyan" aria-hidden />
        What these numbers are, and what they can&apos;t be
      </h2>
      <ul className="space-y-2.5">
        {AI_USAGE_PRECISION.map((item) => (
          <li key={item.figure} className="space-y-1 text-[13px]">
            <p className="flex flex-wrap items-center gap-2 font-semibold text-ec-text">
              <PrecisionTag precision={item.precision} />
              {item.figure}
            </p>
            <p className="text-ec-text-muted">{item.why}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function AiUsagePanel({ report }: { report: AiUsageReport }) {
  return (
    <div className="space-y-6">
      <MonthTable report={report} />
      <TopAccounts report={report} />
      <Limits />
    </div>
  )
}
