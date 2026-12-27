import {
  monthName,
  yearCards,
  type YearCardId,
  type YearSnapshot,
} from "@/lib/backstage/year-snapshot"

import { Bento, BentoLabel } from "./BackstagePrimitives"
import { MonthBars } from "./MonthBars"

/** Same hues as the Users cards: cyan is activity, violet is money. */
const TONE: Record<YearCardId, { text: string; bar: string }> = {
  signups: { text: "text-ec-cyan", bar: "var(--ec-cyan)" },
  created: { text: "text-ec-cyan", bar: "var(--ec-cyan)" },
  analysed: { text: "text-ec-cyan", bar: "var(--ec-cyan)" },
  first_payments: { text: "text-ec-violet", bar: "var(--ec-violet)" },
  paying: { text: "text-ec-violet", bar: "var(--ec-violet)" },
  ai_orderings: { text: "text-ec-cyan", bar: "var(--ec-cyan)" },
}

/** The year's totals: a name, a number, one line and its months. */
export function YearCards({ snapshot }: { snapshot: YearSnapshot }) {
  const partialIndex = snapshot.currentMonth
    ? snapshot.months.indexOf(snapshot.currentMonth)
    : -1

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      {yearCards(snapshot).map((card) => (
        <Bento key={card.id} tone="panel" className="flex flex-col gap-3 p-4">
          <div className="space-y-1.5">
            <BentoLabel>{card.label}</BentoLabel>
            {card.total === null ? (
              <p className="font-heading text-xl leading-[1.875rem] font-bold text-ec-text-dim">
                no data
              </p>
            ) : (
              <p className={`font-heading text-3xl leading-none font-bold ${TONE[card.id].text}`}>
                {card.total}
                {card.atLeast ? (
                  <span className="ml-1.5 text-[12px] font-normal text-ec-amber">at least</span>
                ) : null}
              </p>
            )}
            <p className="text-[12px] text-ec-text-dim">{card.sub}</p>
          </div>
          <div className="mt-auto">
            <MonthBars
              label={card.label}
              months={snapshot.months.map(monthName)}
              values={card.months}
              // How many pay is a reading, not a sum still growing.
              partialIndex={card.id === "paying" ? -1 : partialIndex}
              color={TONE[card.id].bar}
            />
          </div>
        </Bento>
      ))}
    </div>
  )
}
