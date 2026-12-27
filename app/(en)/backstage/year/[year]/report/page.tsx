import type { Metadata } from "next"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"

import { requireBackstageSession } from "@/lib/backstage/guard"
import { parseSnapshotYear } from "@/lib/backstage/snapshot-years"
import { buildSnapshotCsv } from "@/lib/backstage/year-snapshot"
import { getYearSnapshot } from "@/services/year-snapshot-service"

import { DownloadCsvButton } from "../../../DownloadCsvButton"
import { YearReport } from "../../../YearReport"
import { YearTable } from "../../../YearTable"

export const metadata: Metadata = {
  title: "Year report",
}

/** The year with all its text: sources, start dates, limits and notes by month. */
export default async function BackstageYearReportPage({
  params,
}: {
  params: Promise<{ year: string }>
}) {
  await requireBackstageSession()

  const year = parseSnapshotYear((await params).year)
  if (year === null) notFound()

  if (year > new Date().getUTCFullYear()) redirect(`/backstage/year/${year}`)

  const snapshot = await getYearSnapshot(year)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href={`/backstage/year/${year}`} className="text-[13px] text-ec-cyan hover:underline">
            ← Year {year}
          </Link>
          <h1 className="font-heading text-2xl font-bold">Year {year}, report</h1>
        </div>
        <DownloadCsvButton
          csv={buildSnapshotCsv(snapshot)}
          filename={`energycurve-${year}-read-${snapshot.asOf}.csv`}
        />
      </div>

      <YearTable snapshot={snapshot} />
      <YearReport snapshot={snapshot} />
    </div>
  )
}
