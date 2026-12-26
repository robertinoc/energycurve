import type { Metadata } from "next"

import { listPendingDeletions } from "@/services/account-deletion-service"
import { getRecentAdminActions } from "@/services/admin-audit-service"
import { listOpenPrivacyRequests } from "@/services/privacy-request-service"
import { readRecentSmartOrderRuns } from "@/services/smart-order-run-service"
import { requireBackstageSession } from "@/lib/backstage/guard"
import { getRevenueData } from "@/services/backstage-revenue-service"
import { smartOrderHealth } from "@/lib/backstage/smart-order-health"
import {
  getBackstageUsersSnapshot,
  getRecentAnalyses,
} from "@/services/backstage-service"

import { ActivityFeed } from "./ActivityFeed"
import { KpiCards } from "./KpiCards"
import { PendingDeletions } from "./PendingDeletions"
import { PrivacyRequestQueue } from "./PrivacyRequestQueue"
import { RevenuePanel } from "./RevenuePanel"
import { SmartOrderHealthPanel } from "./SmartOrderHealthPanel"

import { DecisionDashboards } from "./DecisionDashboards"
import { MostActiveUsers } from "./MostActiveUsers"
import { UsersTable } from "./UsersTable"

export const metadata: Metadata = {
  title: "Users",
}

import {
  fetchToolUsage,
  fetchWallEvents,
  isPostHogReportingConfigured,
  PERSON_FACTS_ROW_LIMIT,
} from "@/lib/backstage/posthog-reporting"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

export default async function BackstageUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; plan?: string; q?: string; billing?: string }>
}) {
  await requireBackstageSession()

  const initialFilters = await searchParams
  const [
    { users, kpis, courtesyWithSubscription, acquisition, personFactsTruncated, internalAccounts, heardFrom },
    recentAnalyses,
    adminActions,
    privacyRequests,
    pendingDeletions,
    toolUsage,
    smartOrderRuns,
    revenueData,
    wallEvents,
  ] = await Promise.all([
    getBackstageUsersSnapshot(),
    getRecentAnalyses(),
    getRecentAdminActions(),
    listOpenPrivacyRequests(),
    listPendingDeletions(),
    fetchToolUsage(),
    readRecentSmartOrderRuns(),
    getRevenueData(),
    fetchWallEvents(),
  ])

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="font-heading text-2xl font-bold">Users</h1>
        <p className="text-sm text-ec-text-dim">
          Every registered profile, with product activity and account controls.
        </p>
      </div>

      {/* First, above everything: the feature that carries the paid plans can
          fall back for weeks without anyone noticing, and did. */}
      <SmartOrderHealthPanel health={smartOrderHealth(smartOrderRuns)} />

      {!isPostHogReportingConfigured() ? (
        <Alert>
          <AlertTitle>Country &amp; Source are running blind</AlertTitle>
          <AlertDescription>
            Both columns fill from PostHog, and POSTHOG_PERSONAL_API_KEY /
            POSTHOG_PROJECT_ID are not set in this environment — so they only
            show countries recorded by visits since migration 0033. The
            Analytics tab needs the same two variables.
          </AlertDescription>
        </Alert>
      ) : null}

      {personFactsTruncated ? (
        <Alert>
          <AlertDescription>
            PostHog returned its row limit ({PERSON_FACTS_ROW_LIMIT.toLocaleString("en-GB")}{" "}
            people), so Country and Source are missing for the accounts seen
            longest ago.
          </AlertDescription>
        </Alert>
      ) : null}

      <KpiCards
        kpis={kpis}
        courtesyWithSubscription={courtesyWithSubscription}
        internal={internalAccounts}
      />

      <RevenuePanel users={users} data={revenueData} wallEvents={wallEvents} />

      {/* Full width on purpose: with a side column the 8-column table forced
          horizontal scroll at desktop widths. The anchor is the landing spot
          for the Opportunities actions (?status=never#users-table). */}
      <div id="users-table">
        {/* Keyed so a link to another filter on this same page applies it. */}
        <UsersTable
          key={JSON.stringify(initialFilters)}
          users={users}
          initialFilters={initialFilters}
        />
      </div>

      {/* One joined-at window for both dashboards (cohorts + acquisition),
          with presets and a custom from/to. Lote 20's reads still fail on
          their own and say so; the table above never waits on them. */}
      <DecisionDashboards
        users={users}
        acquisition={acquisition}
        toolUsage={toolUsage}
        heardFrom={heardFrom}
      />

      <MostActiveUsers users={users} />

      {/* Feed first by request: what just happened is what gets checked daily;
          the compliance queues below carry their own deadlines and alarms. */}
      <ActivityFeed
        users={users}
        recentAnalyses={recentAnalyses}
        adminActions={adminActions}
      />

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <PrivacyRequestQueue requests={privacyRequests} />
        <PendingDeletions deletions={pendingDeletions} />
      </div>
    </div>
  )
}
