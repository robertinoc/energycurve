import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { buttonVariants } from "@/components/ui/button"
import { requireBackstageSession } from "@/lib/backstage/guard"
import { parseSnapshotYear } from "@/lib/backstage/snapshot-years"
import { buildSnapshotCsv } from "@/lib/backstage/year-snapshot"
import { getYearSnapshot } from "@/services/year-snapshot-service"

import { DownloadCsvButton } from "../../DownloadCsvButton"
import { YearCards } from "../../YearCards"
import { YearTable } from "../../YearTable"

export const metadata: Metadata = {
  title: "Year",
}

/**
 * One year of the product: its totals, and the table behind them. What each
 * number is sits behind the row's icon, and in full in the report and the CSV.
 *
 * Admin-only, and it asks for itself besides the layout, so the reads never
 * start for anyone else. The page gets the finished aggregate: no email, name
 * or id reaches it.
 */
export default async function BackstageYearByYearPage({
  params,
}: {
  params: Promise<{ year: string }>
}) {
  await requireBackstageSession()

  const year = parseSnapshotYear((await params).year)
  if (year === null) notFound()

  if (year > new Date().getUTCFullYear()) {
    return (
      <div className="space-y-6">
        <h1 className="font-heading text-2xl font-bold">Year {year}</h1>
        <p className="text-sm text-ec-text-muted">Starts on 1 January {year}, UTC.</p>
      </div>
    )
  }

  const snapshot = await getYearSnapshot(year)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-2xl font-bold">Year {year}</h1>
        <div className="flex items-center gap-2">
          <Link
            href={`/backstage/year/${year}/report`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Report
          </Link>
          <DownloadCsvButton
            csv={buildSnapshotCsv(snapshot)}
            filename={`energycurve-${year}-read-${snapshot.asOf}.csv`}
          />
        </div>
      </div>

      {snapshot.planCountsReadable ? null : (
        <p role="alert" className="text-[13px] text-ec-amber">
          Monthly paying counts can&apos;t be read: is migration 0042 applied?
        </p>
      )}

      <YearCards snapshot={snapshot} />
      <YearTable snapshot={snapshot} />
    </div>
  )
}
