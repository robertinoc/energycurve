import type { Metadata } from "next"

import { requireBackstageSession } from "@/lib/backstage/guard"
import { getBackstageUsersSnapshot } from "@/services/backstage-service"

import { AudienceDashboard } from "../DecisionDashboards"

export const metadata: Metadata = { title: "Audience" }

export default async function BackstageAudiencePage() {
  await requireBackstageSession()

  const { users, acquisition } = await getBackstageUsersSnapshot()

  return (
    <div className="space-y-5">
      <h1 className="font-heading text-2xl font-bold">Audience</h1>
      <AudienceDashboard users={users} acquisition={acquisition} />
    </div>
  )
}
