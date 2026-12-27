import {
  dayLabel,
  monthName,
  type SnapshotCell,
  type SnapshotRow,
  type YearSnapshot,
} from "@/lib/backstage/year-snapshot"

import { RowInfo } from "./RowInfo"

function Cell({ cell }: { cell: SnapshotCell }) {
  if (cell.kind === "no_data") {
    return (
      <td className="px-2 py-2.5 text-right font-mono text-[10.5px] whitespace-nowrap text-ec-text-dim">
        no data
      </td>
    )
  }

  return (
    <td className="px-2 py-2.5 text-right font-mono text-[14px] font-bold whitespace-nowrap text-ec-text">
      {cell.atLeast ? (
        <span className="mr-1 text-[10px] font-normal text-ec-amber">at least</span>
      ) : null}
      {cell.value}
      {cell.partial ? <span className="text-ec-amber">*</span> : null}
    </td>
  )
}

/** Where a row comes from, since when, and what it can't say. */
export function RowFacts({ row }: { row: SnapshotRow }) {
  return (
    <dl className="space-y-1.5">
      {[
        ["Source", row.source],
        [
          "Since",
          row.firstRecord ? `${row.since}. First record: ${dayLabel(row.firstRecord)}` : row.since,
        ],
        ["Limit", row.limit],
      ].map(([term, text]) => (
        <div key={term}>
          <dt className="inline font-semibold text-ec-text">{term}: </dt>
          <dd className="inline">{text}</dd>
        </div>
      ))}
    </dl>
  )
}

/** The year month by month; each row's source and limits behind its icon. */
export function YearTable({ snapshot }: { snapshot: YearSnapshot }) {
  return (
    <section
      aria-labelledby="year-table-title"
      className="space-y-3 rounded-[20px] border border-ec-border bg-ec-surface/80 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id="year-table-title" className="font-heading text-lg font-bold">
          Month by month
        </h2>
        <p className="text-[12px] text-ec-text-dim">
          <span className="text-ec-amber">*</span> part of the month · read on{" "}
          {dayLabel(snapshot.asOf)}, UTC
        </p>
      </div>
      {/* Focusable, so a keyboard can scroll it. */}
      <div
        className="overflow-x-auto"
        tabIndex={0}
        role="region"
        aria-label={`Year ${snapshot.year} by month, scrollable`}
      >
        <table className="w-full min-w-[1080px] border-collapse text-left">
          <thead>
            <tr className="border-b border-ec-border text-[11px] font-bold tracking-[0.08em] text-ec-text-dim uppercase">
              <th scope="col" className="sticky left-0 z-10 bg-ec-surface py-2 pr-3">
                Metric
              </th>
              {snapshot.months.map((month) => (
                <th key={month} scope="col" className="px-2 py-2 text-right align-top">
                  {monthName(month)}
                  {month === snapshot.currentMonth ? (
                    <span className="block font-normal tracking-normal text-ec-amber normal-case">
                      partial
                    </span>
                  ) : null}
                </th>
              ))}
              <th scope="col" className="px-2 py-2 text-right align-top">
                On record
              </th>
            </tr>
          </thead>
          <tbody>
            {snapshot.rows.map((row) => (
              <tr key={row.id} className="border-b border-ec-border/60 last:border-b-0">
                <th
                  scope="row"
                  className="sticky left-0 z-10 w-40 min-w-40 bg-ec-surface py-1.5 pr-1 text-[13px] font-semibold text-ec-text sm:w-56 sm:min-w-56"
                >
                  <span className="flex items-center justify-between gap-1">
                    {row.label}
                    <RowInfo id={`year-info-${row.id}`} label={row.label}>
                      <h3 className="font-heading text-base font-bold text-ec-text">
                        {row.label}
                      </h3>
                      <p>{row.definition}</p>
                      <RowFacts row={row} />
                    </RowInfo>
                  </span>
                </th>
                {row.cells.map((cell, index) => (
                  <Cell key={snapshot.months[index]} cell={cell} />
                ))}
                <td className="px-2 py-2.5 text-right font-mono text-[14px] font-bold text-ec-cyan">
                  {row.onRecord ?? <span className="font-normal text-ec-text-dim">—</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
