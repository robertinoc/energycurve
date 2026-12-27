import Link from "next/link"
import { ChevronRight } from "lucide-react"

import type { Opportunity, OpportunitySeverity } from "@/lib/backstage/opportunities"
import { WORK_LABELS } from "@/lib/backstage/opportunity-work"

import { Bento, BentoLabel } from "./BackstagePrimitives"

/** The three levels of docs/backstage-contract.md. */
const LEVELS: Record<OpportunitySeverity, { label: string; color: string; border: string }> = {
  high: { label: "Act", color: "#FBBF24", border: "border-[#FBBF24]/35" },
  medium: { label: "Look", color: "#22D3EE", border: "border-[#22D3EE]/30" },
  info: { label: "Know", color: "#9CA3AF", border: "border-white/10" },
}

const DONE = { label: "Done", color: "#4ADE80", border: "border-white/10" }

function Dot({ color }: { color: string }) {
  return (
    <span aria-hidden className="size-1.5 shrink-0 rounded-full" style={{ background: color }} />
  )
}

function OpportunityCard({ item }: { item: Opportunity }) {
  const level = item.solved ? DONE : LEVELS[item.severity]

  return (
    <Bento tone="panel" className={`flex flex-col gap-3 border p-5 ${level.border}`}>
      <div className="flex items-center justify-between gap-3">
        <BentoLabel>{item.title}</BentoLabel>
        <span
          className="inline-flex shrink-0 items-center gap-1.5 text-[12px] font-bold"
          style={{ color: level.color }}
        >
          <Dot color={level.color} />
          {level.label}
        </span>
      </div>

      <div className="space-y-1.5">
        <p
          className="font-heading text-4xl leading-none font-bold"
          style={{ color: level.color }}
        >
          {item.figure}
        </p>
        <p className="text-[13px] text-ec-text-muted">{item.line}</p>
      </div>

      <p className="text-[12px] text-ec-text-dim">
        {item.work ? (
          <>
            <b className="font-bold text-ec-text-muted">{WORK_LABELS[item.work.state]}:</b>{" "}
            {item.work.text}
          </>
        ) : (
          "Nothing in progress"
        )}
      </p>

      <div className="mt-auto space-y-3">
        {item.action ? (
          <Link
            href={item.action.href}
            className="inline-block text-[13px] font-bold text-ec-cyan hover:underline"
          >
            {item.action.label} →
          </Link>
        ) : null}
        <details className="group">
          <summary className="flex cursor-pointer list-none items-center gap-1 text-[12px] text-ec-text-dim hover:text-ec-text [&::-webkit-details-marker]:hidden">
            <ChevronRight
              aria-hidden
              className="size-3.5 transition-transform group-open:rotate-90"
            />
            See more<span className="sr-only"> about {item.title}</span>
          </summary>
          <div className="mt-2 space-y-2 text-[13px] leading-5 text-ec-text-muted">
            {item.detail.map((text) => (
              <p key={text}>{text}</p>
            ))}
          </div>
        </details>
      </div>
    </Bento>
  )
}

const GRID = "grid items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-3"

/** Server component on purpose: the only interactions are links and `details`. */
export function OpportunitiesPanel({
  opportunities,
  notChecked = [],
}: {
  opportunities: Opportunity[]
  /** What could not be read, so its absence isn't good news. */
  notChecked?: string[]
}) {
  const open = opportunities.filter((item) => !item.solved)
  const solved = opportunities.filter((item) => item.solved)

  return (
    <div className="space-y-6">
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-ec-text-muted">
        {(Object.keys(LEVELS) as OpportunitySeverity[]).map((severity) => (
          <li key={severity} className="flex items-center gap-1.5">
            <Dot color={LEVELS[severity].color} />
            <b className="font-bold text-ec-text">
              {open.filter((item) => item.severity === severity).length}
            </b>
            {LEVELS[severity].label.toLowerCase()}
          </li>
        ))}
      </ul>

      {notChecked.length > 0 ? (
        <p className="text-[13px] text-ec-amber">Not checked: {notChecked.join(", ")}.</p>
      ) : null}

      <section aria-label="Open opportunities">
        {open.length === 0 ? (
          <p className="text-[13px] text-ec-text-muted">Nothing to flag today.</p>
        ) : (
          <div className={GRID}>
            {open.map((item) => (
              <OpportunityCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </section>

      {solved.length > 0 ? (
        <details className="group/done">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-bold text-ec-text-muted hover:text-ec-text [&::-webkit-details-marker]:hidden">
            <ChevronRight
              aria-hidden
              className="size-4 transition-transform group-open/done:rotate-90"
            />
            Already acted on
            <span className="font-normal text-ec-text-dim">{solved.length}</span>
          </summary>
          <div className={`mt-4 ${GRID}`}>
            {solved.map((item) => (
              <OpportunityCard key={item.id} item={item} />
            ))}
          </div>
        </details>
      ) : null}
    </div>
  )
}
