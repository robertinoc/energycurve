import { describe, expect, it } from "vitest"

import { getLegalCopy } from "@/lib/content/legal-copy"
import type { SiteLocale } from "@/lib/content/site-copy"

/**
 * H-17, the copy half.
 *
 * The code already keeps `$ip` out of the event payload (`stripClientIp` as
 * `before_send`, proven by `tests/posthog-privacy.test.ts` and
 * `e2e/posthog-payload.spec.ts`). What stayed inaccurate was the privacy copy:
 * the subprocessors page said, in both languages, that we "do not send" PostHog
 * the visitor's IP. The visitor's browser still connects to `us.i.posthog.com`
 * directly, so PostHog sees the IP on the connection — `lib/analytics/posthog-privacy.ts`
 * spells out why "we do not send it your IP" is the one claim the code cannot
 * back. What the code *can* back is that the events carry no IP, so that is what
 * the copy now says.
 *
 * This fails the day the copy goes back to the absolute claim.
 */

const LOCALES: SiteLocale[] = ["en", "es"]

/** The subprocessors-page line about PostHog, for a locale. */
function posthogLine(locale: SiteLocale): string {
  const line = getLegalCopy(locale, "subprocessors")
    .sections.flatMap((section) => section.body)
    .find((paragraph) => paragraph.includes("PostHog"))

  expect(line, `subprocessors copy names PostHog (${locale})`).toBeDefined()

  return line as string
}

describe("the subprocessors copy describes the IP as the code actually handles it (H-17)", () => {
  // The old wording, per locale: a flat promise the connection breaks.
  const FALSE_CLAIM: Record<SiteLocale, RegExp> = {
    en: /do not send (it|you).*IP/i,
    es: /no le mandamos tu dirección IP/i,
  }

  // The truthful half the code guarantees: the IP is removed from the events.
  const TRUE_CLAIM: Record<SiteLocale, RegExp> = {
    en: /strip your IP address from the analytics events/i,
    es: /removemos tu dirección IP a los eventos/i,
  }

  for (const locale of LOCALES) {
    it(`does not promise the IP is never sent (${locale})`, () => {
      expect(posthogLine(locale)).not.toMatch(FALSE_CLAIM[locale])
    })

    it(`says the IP is stripped from the events (${locale})`, () => {
      expect(posthogLine(locale)).toMatch(TRUE_CLAIM[locale])
    })
  }
})
