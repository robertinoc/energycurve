"use client"

import { useEffect, useRef } from "react"
import { ChevronRight } from "lucide-react"

import type { SectionId } from "@/lib/backstage/section-summaries"

/**
 * One closed section of «Details», with its key numbers in the header. A link to
 * `#id` opens it, on load or later.
 */
export function DetailSection({
  id,
  title,
  summary,
  children,
}: {
  id: SectionId
  title: string
  summary: string
  children: React.ReactNode
}) {
  const ref = useRef<HTMLDetailsElement>(null)

  useEffect(() => {
    function open() {
      const element = ref.current

      if (!element) return

      element.open = true
      element.scrollIntoView({ block: "start" })
    }

    function fromHash() {
      if (window.location.hash === `#${id}`) open()
    }

    // A second click on the same link changes no hash, so it is heard here.
    function fromClick(event: MouseEvent) {
      if ((event.target as Element).closest?.(`a[href="#${id}"]`)) open()
    }

    fromHash()
    window.addEventListener("hashchange", fromHash)
    document.addEventListener("click", fromClick)

    return () => {
      window.removeEventListener("hashchange", fromHash)
      document.removeEventListener("click", fromClick)
    }
  }, [id])

  return (
    <details
      ref={ref}
      id={id}
      className="group scroll-mt-4 border-b border-ec-border last:border-b-0"
    >
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-5 py-4 [&::-webkit-details-marker]:hidden">
        <ChevronRight
          aria-hidden
          className="size-4 shrink-0 text-ec-text-dim transition-transform group-open:rotate-90"
        />
        <h3 className="w-24 font-heading text-base font-bold">{title}</h3>
        <span className="text-[13px] text-ec-text-muted">{summary}</span>
      </summary>
      <div className="space-y-5 px-3 pb-5 sm:px-5">{children}</div>
    </details>
  )
}
