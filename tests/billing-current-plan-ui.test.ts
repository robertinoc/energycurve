import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { CheckoutButton } from "@/components/marketing/checkout-button"
import { AiOrderingWall } from "@/components/plans/ai-ordering-wall"
import { BILLING_COPY } from "@/lib/content/billing-copy"
import { SALES_WALL_COPY } from "@/lib/content/sales-wall-copy"
import { formatPeriodReset, nextPeriodStart } from "@/lib/product/usage"

/**
 * What a paying customer reads, after the 12/2026 incident: a PRO customer
 * spent the month's AI orderings, read the wall, and bought PRO a second time
 * believing it added three more.
 */

function decode(html: string): string {
  return html.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&")
}

describe("the AI-ordering wall a PRO account sees", () => {
  const now = new Date("2026-12-13T03:55:00Z")

  function wall(locale: "en" | "es") {
    return decode(
      renderToStaticMarkup(createElement(AiOrderingWall, { upgrade: "pro_plus", locale, now }))
    )
  }

  it("says the limit is monthly, the day it resets, and that paying PRO again adds nothing", () => {
    const en = wall("en")
    expect(en).toMatch(/monthly limit/)
    expect(en).toMatch(/come back on January 1/)
    expect(en).toMatch(/Paying for PRO again doesn't add any/)

    const es = wall("es")
    expect(es).toMatch(/tope mensual/)
    expect(es).toMatch(/vuelven el 1 de enero/)
    expect(es).toMatch(/Pagar PRO otra vez no suma ninguno/)
  })

  it("offers PRO+ as its only way out, one click to the upgrade", () => {
    const en = wall("en")
    expect(en).toContain(">Upgrade to PRO+<")
    expect(en).not.toContain(">See plans<")
    expect(wall("es")).toContain(">Pasar a PRO+<")
    // The redirect opens Stripe's confirmation of the change to the existing
    // subscription, not /pricing and not a new checkout.
    expect(en).toContain('href="/api/sales-wall?wall=ai_ordering_limit&locale=en&upgrade=pro_plus"')
  })

  it("leaves the FREE account's wall as it was", () => {
    const html = decode(
      renderToStaticMarkup(createElement(AiOrderingWall, { upgrade: "pro", locale: "en", now }))
    )
    expect(html).toMatch(/PRO gives you 3 AI orderings a month/)
    expect(html).toContain(`>${SALES_WALL_COPY.cta.en}<`)
    // FREE has nothing to change in place: it buys PRO from /pricing.
    expect(html).not.toContain("upgrade=")
  })
})

describe("the next reset", () => {
  it("is the first of the next UTC month, even late on the last local evening", () => {
    // 31/12 22:00 in Buenos Aires is already 1 January in UTC: the counter has
    // reset, so the next one is February.
    expect(nextPeriodStart(new Date("2027-01-01T01:00:00Z")).toISOString()).toBe(
      "2027-02-01T00:00:00.000Z"
    )
    expect(nextPeriodStart(new Date("2026-12-31T20:00:00Z")).toISOString()).toBe(
      "2027-01-01T00:00:00.000Z"
    )
  })

  it("is printed as the UTC day, not the evening before in a western zone", () => {
    const reset = new Date("2027-01-01T00:00:00Z")
    expect(formatPeriodReset(reset, "en")).toBe("January 1")
    expect(formatPeriodReset(reset, "es")).toBe("1 de enero")
  })
})

describe("the pricing card's button for someone signed in", () => {
  function button(currentPlan: "free" | "pro" | "pro_plus" | null, plan: "pro" | "pro_plus" = "pro") {
    return decode(
      renderToStaticMarkup(
        createElement(CheckoutButton, {
          plan,
          interval: "monthly",
          label: "Get PRO",
          startingLabel: "Taking you to checkout…",
          errorLabel: "Couldn't start checkout.",
          emphasis: true,
          currentPlan,
          locale: "en",
        })
      )
    )
  }

  it("shows the current plan instead of a way to buy it again", () => {
    const html = button("pro")
    expect(html).toContain(BILLING_COPY.currentPlanBadge.en)
    expect(html).toContain("only charge you twice")
    expect(html).not.toMatch(/<button/)
    expect(html).not.toContain("Get PRO")
  })

  it("turns the other paid plan into a plan change, not a purchase", () => {
    const html = button("pro", "pro_plus")
    expect(html).toContain(BILLING_COPY.changePlanCta.en)
    expect(html).toContain(BILLING_COPY.changePlanNote.en)
  })

  it("is the ordinary checkout for a FREE account or a visitor", () => {
    expect(button("free")).toContain("Get PRO")
    expect(button(null)).toContain("Get PRO")
    expect(button(null)).not.toContain(BILLING_COPY.currentPlanBadge.en)
  })
})
