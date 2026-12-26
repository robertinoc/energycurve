import { INTERNAL_REASON_LABELS, type InternalSummary } from "@/lib/backstage/internal-accounts"
import { percentOf } from "@/lib/backstage/rates"
import { ACTIVE_WINDOW_DAYS, type BackstageUserKpis } from "@/lib/backstage/users"

import { Bento, BentoLabel } from "./BackstagePrimitives"

/**
 * The KPI cards on top of the Users tab. Every footnote says what the number is
 * out of, or what it leaves out: the "ran an analysis" count used to sit under
 * "New · 30 days" and read as a share of the new accounts, and "dormant" used
 * to add people who left to people who never started (docs/conversion-plan.md
 * §1 and §2).
 */

interface KpiCard {
  label: string
  value: number
  sub: string
  valueClass: string
}

/** What the number is out of. No rate under 20 cases (docs/backstage-contract.md). */
function outOf(part: number, total: number): string {
  const rate = percentOf(part, total)

  return `${rate ? `${rate} ` : ""}of all ${total} users`
}

export function kpiCards(
  kpis: BackstageUserKpis,
  courtesyWithSubscription: number
): KpiCard[] {
  const total = kpis.totalUsers

  return [
    {
      label: "Total users",
      value: total,
      sub: `every registered account · ${kpis.suspendedUsers} suspended`,
      valueClass: "ec-gradient-text",
    },
    {
      label: `Active · ${ACTIVE_WINDOW_DAYS} days`,
      value: kpis.activeUsers30d,
      sub: `${outOf(kpis.activeUsers30d, total)} · have a set or an analysis, and visited in the last ${ACTIVE_WINDOW_DAYS} days`,
      valueClass: "text-[#4ADE80]",
    },
    {
      label: "Used and left",
      value: kpis.usedAndLeftUsers,
      sub: `${outOf(kpis.usedAndLeftUsers, total)} · have a set or an analysis, no visit in ${ACTIVE_WINDOW_DAYS} days`,
      valueClass: "text-[#FBBF24]",
    },
    {
      label: "Never used",
      value: kpis.neverUsedUsers,
      sub: `${outOf(kpis.neverUsedUsers, total)} · no set, no analysis`,
      valueClass: "text-[#9CA3AF]",
    },
    {
      label: "Reached value",
      value: kpis.usersWithAnalyses,
      sub: `${outOf(kpis.usersWithAnalyses, total)} · ran an analysis, whenever they signed up`,
      valueClass: "text-ec-cyan",
    },
    {
      label: "New · 30 days",
      value: kpis.newUsers30d,
      sub: `${outOf(kpis.newUsers30d, total)} · signed up in the last ${ACTIVE_WINDOW_DAYS} days`,
      valueClass: "text-ec-cyan",
    },
    {
      label: "Paying",
      value: kpis.payingUsers,
      sub: `${outOf(kpis.payingUsers, total)} · ${kpis.proUsers} PRO · ${kpis.proPlusUsers} PRO+ through Stripe, today`,
      valueClass: "text-ec-violet",
    },
    {
      label: "Gifted",
      value: kpis.courtesyUsers,
      sub:
        `${outOf(kpis.courtesyUsers, total)} · courtesy list: PRO+ without paying · not in Paying, not in Free` +
        (courtesyWithSubscription > 0
          ? ` · ${courtesyWithSubscription} also ${courtesyWithSubscription === 1 ? "has" : "have"} a live subscription`
          : ""),
      valueClass: "text-[#F472B6]",
    },
  ]
}

export function KpiCards({
  kpis,
  courtesyWithSubscription,
  internal,
}: {
  kpis: BackstageUserKpis
  courtesyWithSubscription: number
  /** How many match the internal-account rule. They are still counted. */
  internal?: InternalSummary
}) {
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpiCards(kpis, courtesyWithSubscription).map(({ label, value, sub, valueClass }) => (
          <Bento key={label} tone="panel" className="space-y-1.5 p-4">
            <BentoLabel>{label}</BentoLabel>
            <p className={`font-heading text-3xl font-bold leading-none ${valueClass}`}>
              {value}
            </p>
            <p className="font-mono text-[10.5px] text-ec-text-dim">{sub}</p>
          </Bento>
        ))}
      </div>
      <p className="font-mono text-[10.5px] text-ec-text-dim">
        Active + Used and left + Never used + suspended = Total users. A deleted
        set takes its analyses with it, so whoever deleted everything reads as
        never used. A first import now analyses the set by itself, so «Reached
        value» and the Analyses column include analyses nobody asked for.
      </p>
      {internal ? (
        <p className="font-mono text-[10.5px] text-ec-text-dim">
          Internal accounts: {internal.total} of {kpis.totalUsers} match the rule
          {internal.total > 0
            ? ` (${internal.byReason.map((row) => `${row.count} ${INTERNAL_REASON_LABELS[row.reason]}`).join(", ")})`
            : ""}
          . They are still counted in every number here.
        </p>
      ) : null}
    </div>
  )
}
