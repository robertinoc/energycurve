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

function share(part: number, total: number): string {
  return `${total > 0 ? Math.round((part / total) * 100) : 0}%`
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
      sub: `have a set or an analysis, and visited in the last ${ACTIVE_WINDOW_DAYS} days`,
      valueClass: "text-[#4ADE80]",
    },
    {
      label: "Used and left",
      value: kpis.usedAndLeftUsers,
      sub: `have a set or an analysis, no visit in ${ACTIVE_WINDOW_DAYS} days`,
      valueClass: "text-[#FBBF24]",
    },
    {
      label: "Never used",
      value: kpis.neverUsedUsers,
      sub: `${share(kpis.neverUsedUsers, total)} of all ${total} users · no set, no analysis`,
      valueClass: "text-[#9CA3AF]",
    },
    {
      label: "Ran an analysis",
      value: kpis.usersWithAnalyses,
      sub: `${share(kpis.usersWithAnalyses, total)} of all ${total} users, whenever they signed up`,
      valueClass: "text-ec-cyan",
    },
    {
      label: "New · 30 days",
      value: kpis.newUsers30d,
      sub: `${share(kpis.newUsers30d, total)} of all ${total} users`,
      valueClass: "text-ec-cyan",
    },
    {
      label: "Paying",
      value: kpis.payingUsers,
      sub: `${kpis.proUsers} PRO · ${kpis.proPlusUsers} PRO+ through Stripe, today`,
      valueClass: "text-ec-violet",
    },
    {
      label: "Courtesy",
      value: kpis.courtesyUsers,
      sub:
        "PRO+ without paying · not in Paying, not in Free" +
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
}: {
  kpis: BackstageUserKpis
  courtesyWithSubscription: number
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
        never used. A first import now analyses the set by itself, so «Ran an
        analysis» and the Analyses column include analyses nobody asked for.
      </p>
    </div>
  )
}
