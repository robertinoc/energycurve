import { groupedNotes, monthName, dayLabel, type YearSnapshot } from "@/lib/backstage/year-snapshot"

import { RowFacts } from "./YearTable"

/**
 * Everything the Year page keeps behind an icon, written out: what each number
 * is, where it comes from and what it can't say. The CSV carries the same text.
 */
export function YearReport({ snapshot }: { snapshot: YearSnapshot }) {
  return (
    <div className="space-y-6">
      <div className="max-w-3xl space-y-2 text-[13px] text-ec-text-muted">
        <p>
          Read on {dayLabel(snapshot.asOf)}, months in UTC.{" "}
          {snapshot.currentMonth
            ? `${monthName(snapshot.currentMonth)} is still running, so its numbers are partial. `
            : ""}
          «No data» means nothing was recording, which is not a zero. Counts only:
          no names, no addresses.
        </p>
        <p>
          Rows that count accounts count each one once per month: the months
          don&apos;t add up to «on record», which counts each account once in the
          year. An asterisk marks a number that covers only part of the month; the
          notes say from which day.
        </p>
        <p>
          How many pay and how many are gifted is read live for the current month,
          and kept once a day until the month ends. A month nobody kept can&apos;t
          be rebuilt.
        </p>
      </div>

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
              <RowFacts row={row} />
              <ul className="space-y-0.5 text-[12px] text-ec-text-dim">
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
