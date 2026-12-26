"use client"

import { useEffect, useRef, useState } from "react"

import { cn } from "@/lib/utils"

interface SectionRevealProps {
  children: React.ReactNode
  className?: string
}

/**
 * A small slide as a section comes into view, and nothing else.
 *
 * **The content is legible at rest, always.** Until 26/12/2026 a section waited
 * at `opacity: 0` for its reveal, and that failed three ways: the first screen
 * was blank until React attached (SEO-E32), every section stayed invisible for
 * people with reduced motion (banco SEO4.2, 10/10/2026), and a fast scroll
 * showed Features as a nearly empty box until its transition finished. Opacity
 * is no longer part of it, so there is no state in which text can't be read: not
 * without JavaScript, not mid-transition, not in a full-page screenshot.
 *
 * No delay either. A delay on top of the observer only made the page lag behind
 * the scroll. Reduced motion is CSS's job alone; no JavaScript reads it, so the
 * server and the client can't disagree about it.
 *
 * Don't wrap the hero in this: it is already on screen, so there is no entrance.
 */
export function SectionReveal({ children, className }: SectionRevealProps) {
  const ref = useRef<HTMLDivElement | null>(null)
  const [arrived, setArrived] = useState(false)

  useEffect(() => {
    const node = ref.current
    if (arrived || !node) {
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setArrived(true)
        }
      },
      { threshold: 0, rootMargin: "0px 0px -10% 0px" }
    )

    observer.observe(node)

    return () => observer.disconnect()
  }, [arrived])

  return (
    <div
      ref={ref}
      data-reveal={arrived ? "arrived" : "waiting"}
      className={cn(
        "transition-transform duration-500 ease-out motion-reduce:translate-none motion-reduce:transition-none",
        arrived ? "translate-y-0" : "translate-y-4",
        className
      )}
    >
      {children}
    </div>
  )
}
