import type { Metadata } from "next"

import { requireBackstageSession } from "@/lib/backstage/guard"
import { buildSnapshotCsv } from "@/lib/backstage/year-snapshot"
import { getYearSnapshot } from "@/services/year-snapshot-service"

import { DownloadCsvButton } from "../DownloadCsvButton"
import { YearSnapshotPanel } from "../YearSnapshotPanel"

export const metadata: Metadata = {
  title: "Year 2026",
}

/**
 * The 2026 year-end snapshot: the product's year in months, every number with
 * its source and its limit.
 *
 * Admin-only, and it asks for itself besides the layout, so the reads never
 * start for anyone else. The panel and the CSV get the finished aggregate: no
 * email, name or id reaches either.
 */
export default async function BackstageYear2026Page() {
  await requireBackstageSession()

  const snapshot = await getYearSnapshot()

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-heading text-2xl font-bold">Year 2026</h1>
          <p className="max-w-3xl text-sm text-ec-text-dim">
            The year month by month, in UTC, as the data stands today. «No data»
            means nothing was recording, which is not a zero. Counts only: no
            names, no addresses.
          </p>
        </div>
        <DownloadCsvButton
          csv={buildSnapshotCsv(snapshot)}
          filename={`energycurve-2026-read-${snapshot.asOf}.csv`}
        />
      </div>

      <YearSnapshotPanel snapshot={snapshot} />
    </div>
  )
}
