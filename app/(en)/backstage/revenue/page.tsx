import type { Metadata } from "next"

import { requireBackstageSession } from "@/lib/backstage/guard"
import { fetchWallEvents } from "@/lib/backstage/posthog-reporting"
import { getRevenueData } from "@/services/backstage-revenue-service"
import { getBackstageUsersSnapshot } from "@/services/backstage-service"

import { RevenuePanel } from "../RevenuePanel"

export const metadata: Metadata = { title: "Revenue" }

export default async function BackstageRevenuePage() {
  await requireBackstageSession()

  const [{ users }, revenue, wallEvents] = await Promise.all([
    getBackstageUsersSnapshot(),
    getRevenueData(),
    fetchWallEvents(),
  ])

  return (
    <div className="space-y-5">
      <h1 className="font-heading text-2xl font-bold">Revenue</h1>
      <RevenuePanel users={users} data={revenue} wallEvents={wallEvents} />
    </div>
  )
}
