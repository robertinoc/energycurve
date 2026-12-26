import {
  dayLabel,
  groupedNotes,
  monthName,
  type SnapshotCell,
  type YearSnapshot,
} from "@/lib/backstage/year-snapshot"

/**
 * The year in one table, and under it what each row counts, where it comes from
 * and what it can't say. Server component: the numbers and the words both come
 * from `buildYearSnapshot`, so the CSV and the screen can't differ.
 */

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

export function YearSnapshotPanel({ snapshot }: { snapshot: YearSnapshot }) {
  return (
    <div className="space-y-6">
      <section
        aria-labelledby="year-table-title"
        className="space-y-3 rounded-[20px] border border-ec-border bg-ec-surface/80 p-4 sm:p-5"
      >
        <h2
          id="year-table-title"
          className="font-mono text-[11px] font-bold tracking-[0.2em] text-ec-cyan uppercase"
        >
          Month by month
        </h2>
        <p className="text-[13px] text-ec-text-muted">
          Read on {dayLabel(snapshot.asOf)}.{" "}
          {snapshot.currentMonth
            ? `${monthName(snapshot.currentMonth)} is still running, so its numbers are partial. `
            : ""}
          Rows that count accounts count each one once per month: the months
          don&apos;t add up to «on record», which counts each account once in the
          year. <span className="text-ec-amber">*</span> covers only part of the
          month: the notes below say from which day.
        </p>
        <p className="text-[13px] text-ec-text-muted">
          {snapshot.currentMonth
            ? "Paying and courtesy accounts are known for today only. To keep December's, download the CSV before the year ends: from January this page can't show them."
            : "Paying and courtesy accounts are known for today only, and today is outside the year: the December figures are in the CSV downloaded in December, if there is one."}
        </p>
        {/* Focusable, so a keyboard can scroll it. */}
        <div
          className="overflow-x-auto"
          tabIndex={0}
          role="region"
          aria-label="Year 2026 by month, scrollable"
        >
          <table className="w-full min-w-[1080px] border-collapse text-left">
            <thead>
              <tr className="border-b border-ec-border font-mono text-[10.5px] tracking-[0.08em] text-ec-text-dim uppercase">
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
                    className="sticky left-0 z-10 w-36 min-w-36 bg-ec-surface py-2.5 pr-3 text-[13px] font-semibold text-ec-text sm:w-52 sm:min-w-52"
                  >
                    {row.label}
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

      <section aria-labelledby="year-sources-title" className="space-y-3">
        <h2 id="year-sources-title" className="font-heading text-lg font-bold">
          What each number is, and what it can&apos;t say
        </h2>
        <ul className="grid gap-4 lg:grid-cols-2">
          {snapshot.rows.map((row) => (
            <li
              key={row.id}
              className="space-y-2 rounded-[20px] border border-ec-border bg-ec-surface/80 p-4 text-[13px] text-ec-text-muted"
            >
              <h3 className="font-heading text-sm font-bold text-ec-text">{row.label}</h3>
              <p>{row.definition}</p>
              <dl className="space-y-1">
                {[
                  ["Source", row.source],
                  [
                    "Since",
                    row.firstRecord
                      ? `${row.since}. First record: ${dayLabel(row.firstRecord)}`
                      : row.since,
                  ],
                  ["Limit", row.limit],
                ].map(([term, text]) => (
                  <div key={term}>
                    <dt className="inline font-semibold text-ec-text">{term}: </dt>
                    <dd className="inline">{text}</dd>
                  </div>
                ))}
              </dl>
              <ul className="space-y-0.5 font-mono text-[11px] text-ec-text-dim">
                {groupedNotes(row, snapshot.months).map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
