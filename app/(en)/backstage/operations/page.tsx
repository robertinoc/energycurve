import type { Metadata } from "next"

import { requireBackstageSession } from "@/lib/backstage/guard"
import {
  PERSON_FACTS_ROW_LIMIT,
  isPostHogReportingConfigured,
} from "@/lib/backstage/posthog-reporting"
import { smartOrderHealth } from "@/lib/backstage/smart-order-health"
import { listPendingDeletions } from "@/services/account-deletion-service"
import { getRecentAdminActions } from "@/services/admin-audit-service"
import { getBackstageUsersSnapshot, getRecentAnalyses } from "@/services/backstage-service"
import { listOpenPrivacyRequests } from "@/services/privacy-request-service"
import { readRecentSmartOrderRuns } from "@/services/smart-order-run-service"

import { ActivityFeed } from "../ActivityFeed"
import { PendingDeletions } from "../PendingDeletions"
import { PrivacyRequestQueue } from "../PrivacyRequestQueue"
import { SmartOrderHealthPanel } from "../SmartOrderHealthPanel"

export const metadata: Metadata = { title: "Operations" }

export default async function BackstageOperationsPage() {
  await requireBackstageSession()

  const [
    { users, personFactsTruncated },
    recentAnalyses,
    adminActions,
    privacyRequests,
    pendingDeletions,
    smartOrderRuns,
  ] = await Promise.all([
    getBackstageUsersSnapshot(),
    getRecentAnalyses(),
    getRecentAdminActions(),
    listOpenPrivacyRequests(),
    listPendingDeletions(),
    readRecentSmartOrderRuns(),
  ])

  return (
    <div className="space-y-5">
      <h1 className="font-heading text-2xl font-bold">Operations</h1>
      {/* What may need a person goes first; the log of what happened, last. */}
      <SmartOrderHealthPanel health={smartOrderHealth(smartOrderRuns)} />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <PrivacyRequestQueue requests={privacyRequests} />
        <PendingDeletions deletions={pendingDeletions} />
      </div>
      <ActivityFeed
        users={users}
        recentAnalyses={recentAnalyses}
        adminActions={adminActions}
      />
      {!isPostHogReportingConfigured() ? (
        <p className="text-[13px] text-ec-text-muted">
          Set POSTHOG_PERSONAL_API_KEY and POSTHOG_PROJECT_ID to fill Country and Source.
        </p>
      ) : null}
      {personFactsTruncated ? (
        <p className="text-[13px] text-ec-text-muted">
          PostHog stopped at {PERSON_FACTS_ROW_LIMIT.toLocaleString("en-GB")} people: the
          ones seen longest ago have no Country or Source.
        </p>
      ) : null}
    </div>
  )
}
