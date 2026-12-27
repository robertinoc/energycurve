import { redirect } from "next/navigation"

import { requireBackstageSession } from "@/lib/backstage/guard"

/** «Year» with no year is the one in course, in UTC like its months. */
export default async function BackstageYearPage() {
  await requireBackstageSession()

  redirect(`/backstage/year/${new Date().getUTCFullYear()}`)
}
