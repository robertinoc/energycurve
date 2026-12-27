import Link from "next/link"

import type { SectionId, SharePart, SummaryCard } from "@/lib/backstage/section-summaries"
import { cn } from "@/lib/utils"

import { Bento, BentoLabel } from "./BackstagePrimitives"

/** The contract's state colours. */
const STATE = {
  ok: "text-[#4ADE80]",
  warn: "text-[#FBBF24]",
  none: "text-ec-text",
} as const

/** Parts of a whole, each with its name and number: colour never carries it alone. */
function ShareBar({ parts }: { parts: SharePart[] }) {
  const shown = parts.filter((part) => part.count > 0)

  return (
    <div className="space-y-2">
      <div aria-hidden className="flex h-2 gap-0.5">
        {shown.map((part) => (
          <span
            key={part.label}
            className="min-w-1 rounded-[2px]"
            style={{ flexGrow: part.count, flexBasis: 0, background: part.color }}
          />
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-ec-text-muted">
        {shown.map((part) => (
          <li key={part.label} className="flex items-center gap-1.5">
            <span
              aria-hidden
              className="size-2 shrink-0 rounded-[2px]"
              style={{ background: part.color }}
            />
            {part.label} <b className="font-bold text-ec-text">{part.count}</b>
          </li>
        ))}
      </ul>
    </div>
  )
}

const TITLES: Record<SectionId, string> = {
  revenue: "Revenue",
  origin: "Origin",
  audience: "Audience",
  operations: "Operations",
}

/** What each page of Users says at a glance, with its «More». */
export function SummaryCards({ cards }: { cards: SummaryCard[] }) {
  return (
    <section aria-label="Details" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <Bento key={card.id} tone="panel" className="flex flex-col gap-3 p-5">
          <BentoLabel>{TITLES[card.id]}</BentoLabel>
          <div className="space-y-1.5">
            <p
              className={cn(
                "font-heading text-3xl leading-none font-bold",
                card.id === "revenue" && card.state === "none"
                  ? "text-ec-violet"
                  : STATE[card.state]
              )}
            >
              {card.figure}
            </p>
            <p className="text-[13px] text-ec-text-muted">{card.line}</p>
          </div>
          {card.parts ? <ShareBar parts={card.parts} /> : null}
          {card.facts ? (
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ec-text-muted">
              {card.facts.map((fact) => (
                <li key={fact.label}>
                  <b className={cn("font-bold", STATE[fact.state])}>{fact.count}</b>{" "}
                  {fact.label}
                </li>
              ))}
            </ul>
          ) : null}
          <Link
            href={`/backstage/${card.id}`}
            className="mt-auto self-start text-[13px] font-bold text-ec-cyan hover:underline"
          >
            More<span className="sr-only"> on {TITLES[card.id]}</span> →
          </Link>
        </Bento>
      ))}
    </section>
  )
}
