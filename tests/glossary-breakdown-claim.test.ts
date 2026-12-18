import { describe, expect, it } from "vitest"

import { GLOSSARY_BY_ID, GLOSSARY_TERMS } from "@/lib/content/glossary/terms"
import { supportedLocales } from "@/lib/content/site-copy"

/**
 * Banco COPY.3 (copy fix of 16/12/2026): the glossary entry for «breakdown»
 * said the energy curve "shows as a shape" where breakdowns fall. It can't: the
 * curve carries one number per track, a summary of the whole track, so a
 * breakdown inside a track never appears in it. The entry now says so, and
 * says where a DJ does find one (the transitions, the waveform).
 *
 * /glossary/breakdown and /es/glosario/breakdown render this body as is.
 */

/** Rendered prose: links reduced to their text, emphasis marks dropped. */
function prose(markdown: string): string {
  return markdown
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_]/g, "")
    .replace(/\s+/g, " ")
}

const breakdown = GLOSSARY_BY_ID.get("breakdown")

describe("the breakdown entry (banco COPY.3)", () => {
  it("exists, on the slug the bench row opens", () => {
    expect(breakdown?.slug).toEqual({ es: "breakdown", en: "breakdown" })
  })

  it("no longer says the curve shows breakdowns (en)", () => {
    const text = prose(breakdown!.body.en)

    expect(text).not.toMatch(/energy curve shows as a shape/i)
    expect(text).toMatch(/energy curve won't show you this/i)
    expect(text).toMatch(/one number per track/i)
    expect(text).toMatch(/a breakdown never appears in it/i)
    expect(text).toMatch(/listening to the transitions/i)
    expect(text).toMatch(/waveform/i)
  })

  it("no longer says the curve shows breakdowns (es)", () => {
    const text = prose(breakdown!.body.es)

    expect(text).not.toMatch(/curva de energía muestra como forma/i)
    expect(text).toMatch(/curva de energía no lo ve/i)
    expect(text).toMatch(/un número por tema/i)
    expect(text).toMatch(/un breakdown no aparece en ella/i)
    expect(text).toMatch(/escuchando las transiciones/i)
    expect(text).toMatch(/forma de onda/i)
  })

  it("no other entry claims the curve shows what happens inside a track", () => {
    // The class of the mistake, not the one sentence: a term about a section
    // of a track (breakdown, drop, build-up) saying the curve draws it.
    const claim = {
      en: /energy curve[^.]*\b(shows|draws|reveals)\b[^.]*\b(breakdowns?|drops?|build-ups?)\b/i,
      es: /curva de energía[^.]*\b(muestra|dibuja|revela)\b[^.]*\b(breakdowns?|drops?|build-ups?)\b/i,
    }

    for (const term of GLOSSARY_TERMS) {
      for (const locale of supportedLocales) {
        expect(prose(term.body[locale]), `${term.id} (${locale})`).not.toMatch(claim[locale])
      }
    }
  })
})
