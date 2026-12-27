import type { Metadata } from "next"

import { requireBackstageSession } from "@/lib/backstage/guard"
import { buildOpportunities, notChecked } from "@/lib/backstage/opportunities"
import { fetchWallEvents } from "@/lib/backstage/posthog-reporting"
import { getRevenueData } from "@/services/backstage-revenue-service"
import { getBackstageUsersSnapshot } from "@/services/backstage-service"

import { OpportunitiesPanel } from "../OpportunitiesPanel"

export const metadata: Metadata = {
  title: "Opportunities",
}

/** Computed live from the same reads as Users: nothing is stored, so never stale. */
export default async function BackstageOpportunitiesPage() {
  await requireBackstageSession()

  const [{ users, kpis, heardFrom }, revenue, wallEvents] = await Promise.all([
    getBackstageUsersSnapshot(),
    getRevenueData(),
    fetchWallEvents(),
  ])
  const sources = { revenue, wallEvents, heardFrom }

  return (
    <div className="space-y-4">
      <h1 className="font-heading text-2xl font-bold">Opportunities</h1>
      <OpportunitiesPanel
        opportunities={buildOpportunities(users, kpis, new Date(), sources)}
        notChecked={notChecked(sources)}
      />
    </div>
  )
}
