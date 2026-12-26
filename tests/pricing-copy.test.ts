import { describe, expect, it } from "vitest"

import {
  CAPABILITIES,
  type CapabilityKey,
} from "@/lib/product/capabilities"
import { getSiteCopy, supportedLocales } from "@/lib/content/site-copy"
import { PLAN_PRICING } from "@/lib/product/plans"
import { buildPricingStructuredData } from "@/lib/seo"

const PRICES: Record<string, { monthly: RegExp; annual: RegExp | null }> = {
  free: { monthly: /0/, annual: null },
  pro: { monthly: /9[.,]99/, annual: /99/ },
  proPlus: { monthly: /19[.,]99/, annual: /199/ },
}

describe("pricing copy", () => {
  it.each(supportedLocales)("publishes the agreed price ladder (%s)", (locale) => {
    const { plans } = getSiteCopy(locale).pricing

    expect(plans.map((plan) => plan.id)).toEqual(["free", "pro", "proPlus"])

    for (const plan of plans) {
      const expected = PRICES[plan.id]
      expect(plan.price).toMatch(expected.monthly)

      if (expected.annual) {
        expect(plan.annual).not.toBeNull()
        expect(plan.annual as string).toMatch(expected.annual)
      } else {
        expect(plan.annual).toBeNull()
      }
    }
  })

  it.each(supportedLocales)(
    "marks every plan buyable now that checkout ships (%s)",
    (locale) => {
      const { plans } = getSiteCopy(locale).pricing

      // This assertion used to be the opposite: only `free` could be live,
      // because a paid card that looked purchasable when nothing could take money
      // was the failure to guard against. Checkout now exists for both paid
      // tiers, so the guard flips — and the availability test below keeps the
      // schema.org offers honest about it either way.
      expect(plans.filter((plan) => plan.live).map((plan) => plan.id)).toEqual([
        "free",
        "pro",
        "proPlus",
      ])
      for (const plan of plans) {
        expect(plan.cta.trim()).not.toBe("")
        // Still required even for the paid plans: the checkout button replaces the
        // link, but a visitor without JS has to land somewhere sensible.
        expect(plan.ctaHref.startsWith("/")).toBe(true)
      }
    }
  )

  it.each(supportedLocales)("recommends exactly PRO (%s)", (locale) => {
    const { plans } = getSiteCopy(locale).pricing

    expect(plans.filter((plan) => plan.recommended).map((plan) => plan.id)).toEqual(
      ["pro"]
    )
  })

  it.each(supportedLocales)(
    "keeps native export on the free tier (%s)",
    (locale) => {
      const { plans, rows } = getSiteCopy(locale).pricing

      // Exporting back to the booth is what makes the tool usable at all, so
      // it ships free forever — it must never become a paid upgrade, and it
      // must not be sold as a PRO differentiator.
      const exportRow = rows.find((row) =>
        row.capability.toLowerCase().includes("nativ")
      )
      expect(exportRow, "expected a native-export row").toBeDefined()
      expect(exportRow!.free.kind).toBe("yes")
      expect(exportRow!.pro.kind).toBe("yes")
      expect(exportRow!.proPlus.kind).toBe("yes")

      const free = plans.find((plan) => plan.id === "free")!
      const pro = plans.find((plan) => plan.id === "pro")!
      const mentionsExport = (plan: typeof free) =>
        plan.highlights.some((highlight) =>
          /rekordbox|traktor|m3u8/i.test(highlight.text)
        )

      expect(mentionsExport(free)).toBe(true)
      expect(mentionsExport(pro)).toBe(false)
    }
  )

  it.each(supportedLocales)(
    "flags roadmap highlights instead of implying they ship today (%s)",
    (locale) => {
      const { plans } = getSiteCopy(locale).pricing
      const pro = plans.find((plan) => plan.id === "pro")!

      const audio = pro.highlights.find((highlight) =>
        /audio/i.test(highlight.text)
      )
      expect(audio, "expected an audio-analysis highlight on PRO").toBeDefined()
      // BPM-from-audio shipped, so the bullet sells it as available — but it may
      // only claim BPM: key detection is still status:"planned" in capabilities.ts.
      expect(audio!.soon).toBeFalsy()
      expect(audio!.text).not.toMatch(/\bkey\b|tonalidad/i)

      // This used to assert that PRO+ still flagged B2B as soon. b2b_sets shipped
      // on 20 Aug 2026 (sharing plus turn-based reordering), so that assertion
      // was pinning a false "soon" in place. Which bullets may say soon is now
      // decided by the registry: tests/capabilities.test.ts, "card highlights".

      // The free plan promises nothing that isn't already shipped.
      const free = plans.find((plan) => plan.id === "free")!
      expect(free.highlights.every((highlight) => !highlight.soon)).toBe(true)
    }
  )

  // Roadmap-only capabilities, named precisely enough not to collide with the
  // import row (which legitimately mentions "audio files").
  it.each(supportedLocales)(
    "never claims an unbuilt capability is included (%s)",
    (locale) => {
      const { rows } = getSiteCopy(locale).pricing

      // Derived from the registry rather than from a hand-written list. The list
      // version went stale the first time a capability shipped — residency mode was
      // still on it after the gate flipped — and a staleness bug in the test that
      // guards against overclaiming is the worst place to have one.
      const planned = (Object.keys(CAPABILITIES) as CapabilityKey[]).filter(
        (key) => CAPABILITIES[key].status === "planned"
      )

      expect(planned.length).toBeGreaterThan(0)

      for (const key of planned) {
        const row = rows.find((entry) => entry.key === key)

        // Not every planned capability has to appear in the matrix, but one that
        // does must not be sold as included.
        if (!row) {
          continue
        }

        // "yes" here would be a false promise on the page where people decide to
        // pay. Every cell has to read "soon" or "no".
        for (const cell of [row.free, row.pro, row.proPlus]) {
          expect(
            cell.kind,
            `${key} is status:"planned" but its ${locale} matrix row claims it's included`
          ).not.toBe("yes")
        }
      }
    }
  )

  it.each(supportedLocales)("states who charges the card (%s)", (locale) => {
    expect(getSiteCopy(locale).pricing.billingBody).toContain("StageLink LLC")
  })
})

describe("the cards sell the outcome, and the yearly saving is arithmetic", () => {
  it.each(supportedLocales)("no paid card opens on a quota (%s)", (locale) => {
    for (const plan of getSiteCopy(locale).pricing.plans.filter((entry) => entry.annual)) {
      expect(plan.highlights[0].text, plan.id).not.toMatch(/\d|unlimited|ilimitad/i)
    }
  })

  it.each(supportedLocales)("shows what a year saves, from the price table (%s)", (locale) => {
    const amounts = getSiteCopy(locale).pricing.plans.map((plan) => plan.annualSaving)
    const money = (value: number) =>
      locale === "es" ? `u$s${value.toFixed(2).replace(".", ",")}` : `US$${value.toFixed(2)}`

    expect(amounts).toEqual([
      null,
      money(PLAN_PRICING.pro.monthly * 12 - PLAN_PRICING.pro.yearly),
      money(PLAN_PRICING.pro_plus.monthly * 12 - PLAN_PRICING.pro_plus.yearly),
    ])
  })

  it.each(supportedLocales)("quotes the real amounts in the yearly answer (%s)", (locale) => {
    const text = getSiteCopy(locale).pricing.questions.map((item) => item.answer).join(" ")

    for (const { monthly, yearly } of [PLAN_PRICING.pro, PLAN_PRICING.pro_plus]) {
      const year = (monthly * 12).toFixed(2)
      expect(text).toContain(locale === "es" ? year.replace(".", ",") : year)
      expect(text).toContain(`${yearly}`)
    }
  })

  it.each(supportedLocales)("lists nothing as 'on the way' that has shipped (%s)", (locale) => {
    const coming = getSiteCopy(locale).pricing.rows.filter((row) =>
      [row.free, row.pro, row.proPlus].some((cell) => cell.kind === "soon")
    )

    expect(coming.length).toBeGreaterThan(0)
    for (const row of coming) {
      expect(CAPABILITIES[row.key as CapabilityKey].status, row.key).toBe("planned")
      // All or nothing: a row half included would leave the table and take the
      // included half with it.
      expect([row.free, row.pro, row.proPlus].some((cell) => cell.kind === "yes")).toBe(false)
    }
  })
})

describe("pricing structured data", () => {
  it.each(supportedLocales)("marks up exactly the questions the page shows (%s)", (locale) => {
    const graph = buildPricingStructuredData({ locale })["@graph"] as {
      "@type": string
      mainEntity?: { name: string; acceptedAnswer: { text: string } }[]
    }[]
    const faq = graph.filter((node) => node["@type"] === "FAQPage")

    expect(faq).toHaveLength(1)
    expect(
      faq[0].mainEntity!.map((entry) => ({
        question: entry.name,
        answer: entry.acceptedAnswer.text,
      }))
    ).toEqual(
      getSiteCopy(locale).pricing.questions.map(({ question, answer }) => ({ question, answer }))
    )
  })

  it("exposes the price range as an AggregateOffer", () => {
    const graph = buildPricingStructuredData()["@graph"]
    const product = graph.find(
      (node) => (node as { "@type": string })["@type"] === "Product"
    ) as { offers: Record<string, unknown> }

    expect(product).toBeDefined()
    expect(product.offers).toMatchObject({
      "@type": "AggregateOffer",
      priceCurrency: "USD",
      lowPrice: "0",
      highPrice: "19.99",
      offerCount: 3,
    })
  })

  it("advertises availability that matches what the page can actually sell", () => {
    // These two moved together when checkout shipped, and they have to keep
    // moving together: InStock on a plan whose button can't take money is a lie
    // to search engines, and PreOrder on one that can undersells it. Derived from
    // the copy's `live` flag rather than hardcoded, so flipping a plan back
    // without updating the offer fails here.
    const graph = buildPricingStructuredData()["@graph"]
    const product = graph.find(
      (node) => (node as { "@type": string })["@type"] === "Product"
    ) as { offers: { offers: readonly { name: string; availability: string }[] } }

    const byName = Object.fromEntries(
      product.offers.offers.map((offer) => [offer.name, offer.availability])
    )
    const plans = getSiteCopy("en").pricing.plans

    for (const plan of plans) {
      const expected = plan.live
        ? "https://schema.org/InStock"
        : "https://schema.org/PreOrder"

      expect(
        byName[plan.name],
        `${plan.name}: live=${plan.live} on /pricing, availability says ` +
          `${byName[plan.name]}`
      ).toBe(expected)
    }
  })

  it("has all three plans live, with a buyable CTA on the paid ones", () => {
    const plans = getSiteCopy("en").pricing.plans

    expect(plans).toHaveLength(3)
    for (const plan of plans) {
      expect(plan.live, `${plan.name} should be live`).toBe(true)
    }

    // A paid plan still saying "tell me when it's ready" while its button opens
    // Stripe would be the worst of both readings.
    for (const locale of supportedLocales) {
      for (const plan of getSiteCopy(locale).pricing.plans) {
        expect(plan.cta.toLowerCase()).not.toContain("tell me when")
        expect(plan.cta.toLowerCase()).not.toContain("avisame cuando")
      }
    }
  })

  it("gives the interval switch copy in both locales", () => {
    // The switch decides which price is charged, so a missing label would ship a
    // control with no name on the page where money is taken.
    for (const locale of supportedLocales) {
      const copy = getSiteCopy(locale).pricing
      for (const key of [
        "intervalMonthly",
        "intervalYearly",
        "intervalYearlyNote",
        "checkoutStarting",
        "checkoutError",
        "perYear",
      ] as const) {
        expect(copy[key], `${key}.${locale}`).toBeTruthy()
      }
    }
  })

  it("includes a breadcrumb back to the landing page", () => {
    const graph = buildPricingStructuredData()["@graph"]
    const crumbs = graph.find(
      (node) => (node as { "@type": string })["@type"] === "BreadcrumbList"
    ) as { itemListElement: { position: number; item: string }[] }

    expect(crumbs.itemListElement.map((entry) => entry.position)).toEqual([1, 2])
    expect(crumbs.itemListElement[1].item).toContain("/pricing")
  })

  it.each([
    ["en", "https://energycurve.app/", "https://energycurve.app/pricing"],
    ["es", "https://energycurve.app/es", "https://energycurve.app/es/pricing"],
  ] as const)("keeps every URL in its own language (%s)", (locale, home, page) => {
    // `/es/pricing` used to declare a trail ending on the English `/pricing`
    // (found in the December SEO review). Every other Spanish page's
    // breadcrumb stays in Spanish; this one has to as well.
    const graph = buildPricingStructuredData({ locale })["@graph"] as {
      "@type": string
      "@id": string
      url?: string
      itemListElement?: { item: string }[]
    }[]
    const product = graph.find((node) => node["@type"] === "Product")!
    const crumbs = graph.find((node) => node["@type"] === "BreadcrumbList")!

    expect(product.url).toBe(page)
    expect(product["@id"]).toBe(`${page}#product`)
    expect(crumbs["@id"]).toBe(`${page}#breadcrumb`)
    expect(crumbs.itemListElement!.map((entry) => entry.item)).toEqual([home, page])
  })
})
