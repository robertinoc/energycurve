"use client"

import { useEffect, useId, useRef, useState } from "react"
import { Info } from "lucide-react"

/** A definition behind an icon: on hover, on keyboard focus and on tap. */
export function InfoTip({ label, children }: { label: string; children: string }) {
  const id = useId()
  const ref = useRef<HTMLSpanElement>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return

    // iOS doesn't focus a tapped button, so blur alone would leave it open.
    const outside = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false)
    }

    document.addEventListener("pointerdown", outside)
    document.addEventListener("keydown", escape)

    return () => {
      document.removeEventListener("pointerdown", outside)
      document.removeEventListener("keydown", escape)
    }
  }, [open])

  return (
    <span
      ref={ref}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label={`What «${label}» counts`}
        aria-describedby={id}
        onClick={() => setOpen(true)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="absolute top-2 right-2 rounded-full p-1.5 text-ec-text-dim hover:text-ec-text"
      >
        <Info className="size-3.5" aria-hidden />
      </button>
      {/* Spans the card, so it can't run off a phone screen. */}
      <span
        role="tooltip"
        id={id}
        className={
          open
            ? "absolute inset-x-2 top-9 z-30 rounded-lg border border-ec-border bg-ec-surface px-3 py-2 text-[12px] leading-5 text-ec-text shadow-lg"
            : "sr-only"
        }
      >
        {children}
      </span>
    </span>
  )
}
