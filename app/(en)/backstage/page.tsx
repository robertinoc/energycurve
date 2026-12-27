import type { Metadata } from "next"
import { cookies } from "next/headers"

import { listPendingDeletions } from "@/services/account-deletion-service"
import { listOpenPrivacyRequests } from "@/services/privacy-request-service"
import { readRecentSmartOrderRuns } from "@/services/smart-order-run-service"
import { requireBackstageSession } from "@/lib/backstage/guard"
import { getRevenueData } from "@/services/backstage-revenue-service"
import { smartOrderHealth } from "@/lib/backstage/smart-order-health"
import { getBackstageUsersSnapshot } from "@/services/backstage-service"

import { KpiCards } from "./KpiCards"
import { HealthLine, HiddenNotices, NoticesProvider } from "./Notices"
import { SummaryCards } from "./SummaryCards"
import { UsersTable, type UsersTableInitialFilters } from "./UsersTable"

export const metadata: Metadata = {
  title: "Users",
}

import {
  fetchToolUsage,
  fetchWallEvents,
  isPostHogReportingConfigured,
} from "@/lib/backstage/posthog-reporting"
import { channelBreakdown, toAcquisitionInput } from "@/lib/backstage/acquisition"
import { countBy } from "@/lib/backstage/users"
import { buildOpportunities } from "@/lib/backstage/opportunities"
import { buildRevenueReport } from "@/lib/backstage/revenue"
import { HIDDEN_NOTICES_COOKIE, parseHidden } from "@/lib/backstage/hidden-notices"
import {
  audienceCard,
  failingAccounts,
  healthProblems,
  operationsCard,
  originCard,
  revenueCard,
} from "@/lib/backstage/section-summaries"

export default async function BackstageUsersPage({
  searchParams,
}: {
  searchParams: Promise<UsersTableInitialFilters>
}) {
  await requireBackstageSession()

  const initialFilters = await searchParams
  const [
    { users, kpis, courtesyWithSubscription, personFactsTruncated, internalAccounts, heardFrom },
    privacyRequests,
    pendingDeletions,
    toolUsage,
    smartOrderRuns,
    revenueData,
    wallEvents,
  ] = await Promise.all([
    getBackstageUsersSnapshot(),
    listOpenPrivacyRequests(),
    listPendingDeletions(),
    fetchToolUsage(),
    readRecentSmartOrderRuns(),
    getRevenueData(),
    fetchWallEvents(),
  ])

  // The list an opportunity links to, worked out again here: no ids in the URL.
  const linked = initialFilters.list
    ? buildOpportunities(users, kpis, new Date(), {
        revenue: revenueData,
        wallEvents,
        heardFrom,
      }).find((item) => item.id === initialFilters.list)
    : undefined
  const report = revenueData ? buildRevenueReport(users, revenueData) : null
  const health = smartOrderHealth(smartOrderRuns)
  const posthogConfigured = isPostHogReportingConfigured()
  const hidden = parseHidden((await cookies()).get(HIDDEN_NOTICES_COOKIE)?.value)
  // One clock for the server's paint and the browser's.
  const now = new Date().getTime()
  const problems = healthProblems({
    health,
    privacyRequests,
    deletions: pendingDeletions,
    failing: report && failingAccounts(report, users, revenueData!.billing),
    // Which Stripe dashboard the link opens. Only the key's prefix is looked at.
    stripeTestMode: /^(sk|rk)_test_/.test(process.env.STRIPE_SECRET_KEY ?? ""),
    posthog: {
      configured: posthogConfigured,
      failed: wallEvents === null || toolUsage === null,
      truncated: personFactsTruncated,
    },
  })

  return (
    <NoticesProvider
      problems={problems}
      hidden={hidden}
      now={now}
      unread={[
        ...(report ? [] : ["payment:"]),
        ...(health.state === "unknown" ? ["ai:"] : []),
      ]}
    >
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-bold">Users</h1>

      {/* Nothing when all is well. It exists because smart ordering was down for
          weeks and nobody saw it. */}
      <HealthLine />

      <KpiCards
        kpis={kpis}
        courtesyWithSubscription={courtesyWithSubscription}
        internal={internalAccounts}
        beside={<HiddenNotices />}
      />

      <SummaryCards
        cards={[
          revenueCard(report),
          originCard(channelBreakdown(users.map(toAcquisitionInput))),
          audienceCard(countBy(users, (user) => user.countryCode), users.length),
          operationsCard({
            privacyRequests: privacyRequests.length,
            deletions: pendingDeletions.length,
            health,
          }),
        ]}
      />

      {/* Full width on purpose: with a side column the 8-column table forced
          horizontal scroll at desktop widths. The anchor is the landing spot
          for the Opportunities actions (?status=never#users-table). */}
      <div id="users-table">
        {/* Keyed so a link to another filter on this same page applies it. */}
        <UsersTable
          key={JSON.stringify(initialFilters)}
          users={users}
          initialFilters={initialFilters}
          list={linked ? { title: linked.title, ids: linked.accounts } : null}
        />
      </div>
    </div>
    </NoticesProvider>
  )
}
