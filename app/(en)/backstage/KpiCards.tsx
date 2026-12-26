import { INTERNAL_REASON_LABELS, type InternalSummary } from "@/lib/backstage/internal-accounts"
import { percentOf } from "@/lib/backstage/rates"
import { ACTIVE_WINDOW_DAYS, type BackstageUserKpis } from "@/lib/backstage/users"

import { AboutData } from "./AboutData"
import { Bento, BentoLabel } from "./BackstagePrimitives"
import { InfoTip } from "./InfoTip"

/**
 * The KPI cards on top of the Users tab: a name, a number and one short line.
 * The full definition sits behind the info icon. What each number is out of
 * still shows: the "ran an analysis" count used to sit under "New · 30 days"
 * and read as a share of the new accounts (docs/conversion-plan.md §1 and §2).
 */

interface KpiCard {
  label: string
  value: number
  /** Six words at most. */
  sub: string
  info: string
  valueClass: string
}

export function kpiCards(
  kpis: BackstageUserKpis,
  courtesyWithSubscription: number
): KpiCard[] {
  const total = kpis.totalUsers
  // No rate under 20 cases (docs/backstage-contract.md): the counts instead.
  const outOf = (part: number) => {
    const rate = percentOf(part, total)

    return rate ? `${rate} of ${total}` : `of ${total}`
  }

  return [
    {
      label: "Total users",
      value: total,
      sub: `${kpis.suspendedUsers} suspended`,
      info: "Every registered account.",
      valueClass: "ec-gradient-text",
    },
    {
      label: `Active · ${ACTIVE_WINDOW_DAYS} days`,
      value: kpis.activeUsers30d,
      sub: outOf(kpis.activeUsers30d),
      info: `Have a set or an analysis, and visited in the last ${ACTIVE_WINDOW_DAYS} days.`,
      valueClass: "text-[#4ADE80]",
    },
    {
      label: "Used and left",
      value: kpis.usedAndLeftUsers,
      sub: outOf(kpis.usedAndLeftUsers),
      info: `Have a set or an analysis, and no visit in ${ACTIVE_WINDOW_DAYS} days.`,
      valueClass: "text-[#FBBF24]",
    },
    {
      label: "Never used",
      value: kpis.neverUsedUsers,
      sub: outOf(kpis.neverUsedUsers),
      info: "No set and no analysis.",
      valueClass: "text-[#9CA3AF]",
    },
    {
      label: "Reached value",
      value: kpis.usersWithAnalyses,
      sub: `${percentOf(kpis.usersWithAnalyses, total) ?? `${kpis.usersWithAnalyses} of ${total}`} ran an analysis`,
      info: `${kpis.usersWithAnalyses} of all ${total} users ran an analysis, whenever they signed up.`,
      valueClass: "text-ec-cyan",
    },
    {
      label: "New · 30 days",
      value: kpis.newUsers30d,
      sub: outOf(kpis.newUsers30d),
      info: `Signed up in the last ${ACTIVE_WINDOW_DAYS} days.`,
      valueClass: "text-ec-cyan",
    },
    {
      label: "Paying",
      value: kpis.payingUsers,
      sub: `${kpis.proUsers} PRO · ${kpis.proPlusUsers} PRO+`,
      info: `A Stripe subscription in force today, out of all ${total} users. Never a gift.`,
      valueClass: "text-ec-violet",
    },
    {
      label: "Gifted",
      value: kpis.courtesyUsers,
      sub: "PRO+ without paying",
      info:
        `Courtesy list, out of all ${total} users. Not in Paying, not in Free.` +
        (courtesyWithSubscription > 0
          ? ` ${courtesyWithSubscription} also ${courtesyWithSubscription === 1 ? "has" : "have"} a live subscription.`
          : ""),
      valueClass: "text-[#F472B6]",
    },
  ]
}

export function KpiCards({
  kpis,
  courtesyWithSubscription,
  internal,
  beside,
}: {
  kpis: BackstageUserKpis
  courtesyWithSubscription: number
  /** How many match the internal-account rule. They are still counted. */
  internal?: InternalSummary
  /** Sits on the line of «How these are counted». */
  beside?: React.ReactNode
}) {
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpiCards(kpis, courtesyWithSubscription).map(({ label, value, sub, info, valueClass }) => (
          <Bento key={label} tone="panel" className="space-y-1.5 overflow-visible p-4">
            <BentoLabel className="pr-6">{label}</BentoLabel>
            <InfoTip label={label}>{info}</InfoTip>
            <p className={`font-heading text-3xl font-bold leading-none ${valueClass}`}>
              {value}
            </p>
            <p className="text-[12px] text-ec-text-dim">{sub}</p>
          </Bento>
        ))}
      </div>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1">
      <AboutData label="How these are counted">
        <p>
          Active + Used and left + Never used + suspended = Total users. A deleted
          set takes its analyses with it, so whoever deleted everything reads as
          never used. A first import now analyses the set by itself, so «Reached
          value» and the Analyses column include analyses nobody asked for.
        </p>
        {internal ? (
          <p>
            Internal accounts: {internal.total} of {kpis.totalUsers} match the rule
            {internal.total > 0
              ? ` (${internal.byReason.map((row) => `${row.count} ${INTERNAL_REASON_LABELS[row.reason]}`).join(", ")})`
              : ""}
            . They are still counted in every number here.
          </p>
        ) : null}
      </AboutData>
      {beside}
      </div>
    </div>
  )
}
