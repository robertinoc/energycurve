import { describe, expect, it } from "vitest"

import { getLegalCopy } from "@/lib/content/legal-copy"
import type { SiteLocale } from "@/lib/content/site-copy"

/**
 * Robertino's decisions of 17/12/2026 on the published legal text, pinned so a
 * later edit cannot quietly undo one of them.
 *
 * 1. The AI reordering runs under performance of a contract (pendientes row
 *    52, option a). The policy used to put it under consent, withdrawable "with
 *    one click in the same place" — a place that does not exist.
 * 2. The first-touch paragraph (row 29) is published, as approved.
 * 3. PostHog's "Discard client IP data" was switched on on 17/12/2026 (rows 1
 *    and 2): the subprocessors line says the IP reaches PostHog and is
 *    discarded, which is true only with that setting on.
 */

const LOCALES: SiteLocale[] = ["en", "es"]

function body(locale: SiteLocale, doc: "privacy" | "subprocessors"): string[] {
  return getLegalCopy(locale, doc).sections.flatMap((section) => section.body)
}

const AI_BASIS: Record<SiteLocale, RegExp> = {
  en: /^The AI reordering suggestion: because you asked for it\..*\(performance of a contract\)\.$/,
  es: /^La sugerencia de reordenamiento con IA: porque la pediste\..*\(ejecución de un contrato\)\.$/,
}

const CONSENT_LINE: Record<SiteLocale, RegExp> = {
  en: /your consent, given per feature/,
  es: /tu consentimiento, dado por función/,
}

const AI_WORD: Record<SiteLocale, RegExp> = {
  en: /\bAI\b/,
  es: /\bIA\b/,
}

const FIRST_TOUCH: Record<SiteLocale, string> = {
  en: "If you accept analytics, we also keep, with your account, where your first visit came from: the site or campaign that sent you (for example Instagram or Google), the public page you arrived on, and when. Never the full address you came from. We use it only to count, in aggregate, which channels bring people to EnergyCurve.",
  es: "Si aceptás la analítica, guardamos además, con tu cuenta, de dónde llegó tu primera visita: el sitio o la campaña que te trajo (por ejemplo, Instagram o Google), la página pública por la que entraste y cuándo. Nunca la dirección completa de la que venías. Lo usamos sólo para contar, en conjunto, qué canales traen gente a EnergyCurve.",
}

const IP_DISCARDED: Record<SiteLocale, RegExp> = {
  en: /reaches PostHog with each request.*PostHog discards it instead of storing it/,
  es: /le llega a PostHog con cada pedido.*PostHog la descarta en vez de guardarla/,
}

/** Everything the 16/12 audit found going to Anthropic (§1). */
const ANTHROPIC_FIELDS: Record<SiteLocale, RegExp[]> = {
  en: [/title/, /artist/, /tempo/, /key/, /energy/, /genre/, /context/, /target curve/],
  es: [/título/, /artista/, /tempo/, /tonalidad/, /energía/, /género/, /contexto/, /curva objetivo/],
}

describe.each(LOCALES)("the %s privacy policy", (locale) => {
  const lines = body(locale, "privacy")

  it("puts the AI reordering under performance of a contract", () => {
    expect(lines.some((line) => AI_BASIS[locale].test(line))).toBe(true)
  })

  it("no longer lists the AI reordering among the consents", () => {
    const consent = lines.find((line) => CONSENT_LINE[locale].test(line))

    expect(consent).toBeDefined()
    expect(consent).not.toMatch(AI_WORD[locale])
  })

  it("publishes the approved first-touch paragraph, word for word", () => {
    expect(lines).toContain(FIRST_TOUCH[locale])
  })

  it("names everything that goes to Anthropic", () => {
    const line = lines.find((paragraph) => paragraph.startsWith("Anthropic"))

    expect(line).toBeDefined()
    for (const field of ANTHROPIC_FIELDS[locale]) {
      expect(line).toMatch(field)
    }
  })
})

describe.each(LOCALES)("the %s subprocessors page", (locale) => {
  const lines = body(locale, "subprocessors")

  it("says PostHog discards the IP of the connection", () => {
    const line = lines.find((paragraph) => paragraph.startsWith("PostHog"))

    expect(line).toMatch(IP_DISCARDED[locale])
  })

  it("names everything that goes to Anthropic", () => {
    const line = lines.find((paragraph) => paragraph.startsWith("Anthropic"))

    expect(line).toBeDefined()
    for (const field of ANTHROPIC_FIELDS[locale]) {
      expect(line).toMatch(field)
    }
  })
})
