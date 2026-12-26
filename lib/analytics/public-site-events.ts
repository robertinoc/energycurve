"use client"

import posthog from "posthog-js"

import { analyticsRunning } from "@/components/analytics/analytics-runtime"
import type { SiteLocale } from "@/lib/content/site-copy"
import { readConsent } from "@/lib/privacy/consent"

/**
 * What the landing and /pricing tell PostHog: which door people use, how far
 * they read, and what they still ask.
 *
 * Six events with closed vocabularies. The list for whoever reads PostHog, with
 * the question each one answers, is docs/analytics/eventos-sitio-publico.md;
 * tests/public-site-events.test.ts fails if the two disagree.
 *
 * Same gate as every browser event: nothing leaves without a yes in the banner.
 * So these count people who accepted, never everybody. Read them as shares and
 * steps, not as totals.
 *
 * **Nothing about the file or the music**, here as in the free tool: the box
 * reports that a file came in and how, never its name, size or format.
 */

export type PublicPage = "landing" | "pricing"

interface PublicSiteEvents {
  /** A button of the first screen. `choose_file` opens the file picker. */
  hero_click: { locale: SiteLocale; button: "choose_file" | "example" | "signup" }
  /** A file actually went through the hero's box, on its way to the tool. */
  hero_tool_used: { locale: SiteLocale; method: "picked" | "dropped" }
  /** `all` is the landing's link to the whole table. */
  plan_click: {
    locale: SiteLocale
    page: PublicPage
    plan: "free" | "pro" | "pro_plus" | "all"
    /** Only where there is a switch, i.e. on /pricing. */
    interval?: "monthly" | "yearly"
  }
  billing_interval_change: { locale: SiteLocale; interval: "monthly" | "yearly" }
  /** `question` is the entry's id in site-copy.ts, the same in both languages. */
  faq_open: { locale: SiteLocale; page: PublicPage; question: string }
  /** On screen for a second. `position` counts from 1, top to bottom. */
  section_view: {
    locale: SiteLocale
    page: PublicPage
    section: string
    position: number
  }
}

/** False when nothing was sent, so a once-per-visit caller can try again. */
export function capturePublicSiteEvent<Name extends keyof PublicSiteEvents>(
  event: Name,
  properties: PublicSiteEvents[Name]
): boolean {
  if (!analyticsRunning(readConsent())) {
    return false
  }

  posthog.capture(event, properties)

  return true
}

/** The copy's plan id, as the rest of the events and the API spell it. */
export function planKey(id: string): "free" | "pro" | "pro_plus" {
  return id === "proPlus" ? "pro_plus" : id === "pro" ? "pro" : "free"
}
