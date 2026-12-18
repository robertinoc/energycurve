import { describe, expect, it } from "vitest"

import { ISSUE_COPY, MARKER_LABELS } from "@/lib/content/analysis-copy"
import { supportedLocales } from "@/lib/content/site-copy"

/**
 * Banco COPY.2, the copy half: «off the curve» quotes the TRACK's ideal point
 * and a narrow band around it, never the whole set's range (copy fix of
 * 16/12/2026). The numbers half — that the track really sits outside the band
 * the sentence quotes — is tests/recommendations.test.ts, «the example set's
 * advice says what the engine measured».
 */
describe("the off-the-curve issue (banco COPY.2)", () => {
  const copy = ISSUE_COPY.context_range

  it("is called what it is, in both languages", () => {
    expect(copy.title).toEqual({
      en: "Off the curve at this point",
      es: "Fuera de la curva en este punto",
    })
    expect(MARKER_LABELS.context_range).toEqual({ en: "OFF CURVE", es: "FUERA DE CURVA" })
  })

  for (const locale of supportedLocales) {
    it(`quotes the ideal at that point and its band, not the set's range (${locale})`, () => {
      for (const template of [copy.body[locale], copy.recommendation[locale]]) {
        expect(template).toContain("{idealMin}")
        expect(template).toContain("{idealMax}")
        // {min} and {max} are the whole ideal curve's range: the old sentence.
        expect(template).not.toMatch(/\{min\}|\{max\}/)
      }
      expect(copy.body[locale]).toContain("{ideal}")
      expect(copy.body[locale]).toContain("{score}")
    })
  }
})
