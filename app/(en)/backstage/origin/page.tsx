import type { Metadata } from "next"

import { requireBackstageSession } from "@/lib/backstage/guard"
import { fetchToolUsage } from "@/lib/backstage/posthog-reporting"
import { getBackstageUsersSnapshot } from "@/services/backstage-service"

import { OriginDashboard } from "../DecisionDashboards"

export const metadata: Metadata = { title: "Origin" }

export default async function BackstageOriginPage() {
  await requireBackstageSession()

  const [{ users, acquisition, heardFrom }, toolUsage] = await Promise.all([
    getBackstageUsersSnapshot(),
    fetchToolUsage(),
  ])

  return (
    <div className="space-y-5">
      <h1 className="font-heading text-2xl font-bold">Origin</h1>
      <OriginDashboard
        users={users}
        acquisition={acquisition}
        toolUsage={toolUsage}
        heardFrom={heardFrom}
      />
    </div>
  )
}
