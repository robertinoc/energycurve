import type { HeardFromGroup, HeardFromSummary } from "@/lib/backstage/heard-from"
import { percentOf } from "@/lib/backstage/rates"
import { HEARD_FROM_LABELS } from "@/lib/product/heard-from"

import { AboutData } from "./AboutData"
import { Bento, BentoLabel } from "./BackstagePrimitives"

const GROUPS: Array<{ id: HeardFromGroup; label: string }> = [
  { id: "fresh", label: "New accounts" },
  { id: "existing", label: "Existing accounts" },
  { id: "paying", label: "Paying" },
]

const day = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
})

/** Null summary: the columns could not be read, which is not the same as zero. */
export function HeardFromPanel({ summary }: { summary: HeardFromSummary | null }) {
  return (
    <Bento tone="panel" className="space-y-3 p-5">
      <BentoLabel>What they told us</BentoLabel>
      {!summary ? (
        <p className="text-[13px] text-ec-text-muted">
          No data: the answers could not be read. Until migration 0041 is applied in this
          environment, nobody is asked.
        </p>
      ) : !summary.since ? (
        <p className="text-[13px] text-ec-text-muted">Nobody has seen the question yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[340px] text-left text-[13px]">
            <thead className="text-[11px] text-ec-text-dim">
              <tr>
                <th className="py-1 pr-3 font-normal">Answer</th>
                {GROUPS.map((group) => (
                  <th key={group.id} className="py-1 pr-3 text-right font-normal">
                    {group.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="text-ec-text-muted">
              <tr className="border-t border-ec-border text-ec-text">
                <th className="py-1.5 pr-3 font-bold">Answered / saw it</th>
                {GROUPS.map(({ id }) => {
                  const { answered, saw } = summary.groups[id]
                  const rate = percentOf(answered, saw)

                  return (
                    <td key={id} className="py-1.5 pr-3 text-right font-mono">
                      {answered} / {saw}
                      {rate ? ` · ${rate}` : ""}
                    </td>
                  )
                })}
              </tr>
              {summary.byAnswer.map((row) => (
                <tr key={row.answer} className="border-t border-ec-border">
                  <th className="py-1.5 pr-3 font-normal">{HEARD_FROM_LABELS[row.answer].en}</th>
                  {GROUPS.map(({ id }) => {
                    const rate = percentOf(row[id], summary.groups[id].answered)

                    return (
                      <td key={id} className="py-1.5 pr-3 text-right font-mono">
                        {row[id]}
                        {rate ? ` · ${rate}` : ""}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <AboutData>
      <p>
        What the accounts in this period chose when asked. Not mixed with the automatic origin.
        {summary?.since
          ? ` New = registered after the question was first shown (${day.format(new Date(summary.since))}).`
          : ""}{" "}
        Paying accounts are also counted in one of the other two. No percentages under 20 cases.
      </p>
      </AboutData>
    </Bento>
  )
}
