import { describe, expect, it } from "vitest"

import { getSiteCopy, type SiteLocale } from "@/lib/content/site-copy"

/**
 * The home page's positioning and the FAQ answer about Rekordbox and Mixed In
 * Key used to say EnergyCurve was "the only one" that analyzes a set as a
 * whole. Since 07/12/2026 Mixed In Key Pro and SetFlow say comparable things
 * (`docs/seo/competitor-facts-2026-12-07.md`), so Robertino decided on
 * 17/12/2026 (pendientes row 53) to drop the claim and lean on the difference
 * that holds: EnergyCurve reads the set the DJ built.
 */

const LOCALES: SiteLocale[] = ["en", "es"]

const EXCLUSIVITY = /\bthe only one\b|\bthe only tool\b|\bel único\b|\bla única\b/i

function faqAnswer(locale: SiteLocale): string {
  const item = getSiteCopy(locale).faq.items.find((entry) =>
    /Rekordbox/.test(entry.question)
  )

  expect(item, `FAQ about Rekordbox exists (${locale})`).toBeDefined()

  return (item as { answer: string }).answer
}

describe.each(LOCALES)("%s positioning copy", (locale) => {
  it("the home page section makes no exclusivity claim", () => {
    expect(getSiteCopy(locale).diff.body).not.toMatch(EXCLUSIVITY)
  })

  it("the FAQ answer about Rekordbox and Mixed In Key makes none either", () => {
    expect(faqAnswer(locale)).not.toMatch(EXCLUSIVITY)
  })

  it("both say what holds instead: it reads the set you built", () => {
    const built = locale === "en" ? /the set you built/ : /el set que armaste vos/

    expect(getSiteCopy(locale).diff.body).toMatch(built)
    expect(faqAnswer(locale)).toMatch(built)
  })
})

it("the Spanish home page uses the approved sentence, word for word", () => {
  expect(getSiteCopy("es").diff.body).toBe(
    "Mixed In Key te dice qué es cada tema. Rekordbox y Traktor los guardan y los reproducen. EnergyCurve lee el set que armaste vos y te muestra dónde crece el momentum, dónde las transiciones pierden impacto y qué temas mover."
  )
})
