import { redirect } from "next/navigation"

import { requireBackstageSession } from "@/lib/backstage/guard"

/** The address the 2026 page had before there was one per year. */
export default async function BackstageYear2026Page() {
  await requireBackstageSession()

  redirect("/backstage/year/2026")
}
