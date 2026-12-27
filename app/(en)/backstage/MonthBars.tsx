"use client"

import { useState } from "react"

/**
 * Twelve bars and one line that names a month: the one under the pointer or the
 * finger, or else the latest. A month with no data is a dash, never a bar at
 * zero. Every value is also in the table below, which is what a screen reader
 * gets.
 */
export function MonthBars({
  label,
  months,
  values,
  partialIndex,
  color,
}: {
  label: string
  /** Short names, January first. */
  months: string[]
  values: Array<number | null>
  /** The month still running, drawn lighter. -1 = none. */
  partialIndex: number
  color: string
}) {
  const [picked, setPicked] = useState<number | null>(null)
  const max = Math.max(...values.map((value) => value ?? 0), 1)
  const latest = values.findLastIndex((value) => value !== null)
  const shown = picked ?? latest

  return (
    <div className="space-y-1.5" aria-hidden="true" data-chart={label}>
      <div
        className="flex h-12 items-end"
        // Lifting a finger also «leaves»: on touch the month stays picked.
        onPointerLeave={(event) => event.pointerType === "mouse" && setPicked(null)}
      >
        {values.map((value, index) => (
          <span
            key={months[index]}
            onPointerEnter={() => setPicked(index)}
            onPointerDown={() => setPicked(index)}
            className="flex h-full flex-1 items-end px-px"
          >
            {value === null ? (
              <span className="mx-auto mb-px h-px w-1.5 bg-ec-text-dim/60" />
            ) : (
              <span
                className="w-full rounded-t-[3px]"
                style={{
                  height: value === 0 ? 2 : `${Math.max(8, (value / max) * 100)}%`,
                  background: color,
                  opacity: index === picked ? 1 : index === partialIndex ? 0.45 : 0.8,
                }}
              />
            )}
          </span>
        ))}
      </div>
      <p className="h-4 text-[12px] leading-4 text-ec-text-dim">
        {shown >= 0 ? (
          <>
            {months[shown]}{" "}
            <span className="font-mono text-ec-text-muted">{values[shown] ?? "no data"}</span>
            {shown === partialIndex ? " so far" : ""}
          </>
        ) : null}
      </p>
    </div>
  )
}
