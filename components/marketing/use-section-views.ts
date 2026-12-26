"use client"

import { useEffect } from "react"

import { capturePublicSiteEvent, type PublicPage } from "@/lib/analytics/public-site-events"
import type { SiteLocale } from "@/lib/content/site-copy"
import { analyticsAllowed } from "@/lib/privacy/consent"
import { useConsent } from "@/lib/privacy/use-consent"

/** Long enough that jumping to an anchor doesn't count what flew past. */
export const SECTION_DWELL_MS = 1000

/** Fine steps: a section several screens tall never gets far past ratio 0. */
const THRESHOLDS = Array.from({ length: 21 }, (_, step) => step / 20)

/**
 * Seen means half of the section, or 40% of the screen, whichever comes first.
 * Half alone would never happen for a section taller than two screens, and a
 * share of the screen alone would never happen for a short one.
 */
export function isSeen(entry: {
  isIntersecting: boolean
  intersectionRatio: number
  intersectionRect: { height: number }
  rootBounds: { height: number } | null
}): boolean {
  if (!entry.isIntersecting) {
    return false
  }

  const screen = entry.rootBounds?.height ?? window.innerHeight

  return entry.intersectionRatio >= 0.5 || entry.intersectionRect.height >= screen * 0.4
}

/**
 * Scroll depth, by section instead of by percentage: `[data-section]` elements
 * report once per page load. Without a yes in the banner nothing is observed at
 * all, and a yes given halfway down starts from what is on screen then.
 */
export function useSectionViews(page: PublicPage, locale: SiteLocale): void {
  const consent = useConsent()

  useEffect(() => {
    if (!analyticsAllowed(consent)) {
      return
    }

    const sections = [...document.querySelectorAll<HTMLElement>("[data-section]")]
    const timers = new Map<Element, number>()
    const stop = (target: Element) => {
      window.clearTimeout(timers.get(target))
      timers.delete(target)
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const { target } = entry

          if (!isSeen(entry)) {
            stop(target)
          } else if (!timers.has(target)) {
            timers.set(
              target,
              window.setTimeout(() => {
                const sent = capturePublicSiteEvent("section_view", {
                  locale,
                  page,
                  section: (target as HTMLElement).dataset.section ?? "",
                  position: sections.indexOf(target as HTMLElement) + 1,
                })

                if (sent) {
                  observer.unobserve(target)
                } else {
                  timers.delete(target)
                }
              }, SECTION_DWELL_MS)
            )
          }
        }
      },
      { threshold: THRESHOLDS }
    )

    for (const section of sections) {
      observer.observe(section)
    }

    return () => {
      observer.disconnect()
      for (const timer of timers.values()) {
        window.clearTimeout(timer)
      }
    }
  }, [consent, page, locale])
}
