import { existsSync, readdirSync } from "node:fs"
import { join } from "node:path"

import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, describe, expect, it, vi } from "vitest"

import { Testimonials } from "@/components/marketing/testimonials"
import { FOUNDER } from "@/lib/content/founder"
import { getSiteCopy, supportedLocales } from "@/lib/content/site-copy"
import { TESTIMONIALS } from "@/lib/content/testimonials"
import { analyzeForTool } from "@/lib/tools/energy-curve"
import { EXAMPLE_SET, EXAMPLE_SET_NAME } from "@/lib/tools/example-set"
import { handOffFile, takeHandedOffFile } from "@/lib/tools/handoff"

/** The landing as rebuilt on 26/12/2026: what it may claim, and with what. */

const publicFile = (path: string) => join(process.cwd(), "public", path)

/** Every string in the resolved copy, whatever it hangs from. */
function strings(value: unknown): string[] {
  if (typeof value === "string") return [value]
  if (value && typeof value === "object") return Object.values(value).flatMap(strings)
  return []
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("the picture of the product", () => {
  it.each(supportedLocales)("exists, in both crops (%s)", (locale) => {
    expect(existsSync(publicFile(`landing/example-analysis-${locale}.webp`))).toBe(true)
    expect(existsSync(publicFile(`landing/example-analysis-${locale}-phone.webp`))).toBe(true)
  })

  // If this fails, scoring changed and the picture on the landing is out of
  // date: run scripts/capture-example-analysis.mjs and fix the caption.
  it("still says what the tool says about the example set", () => {
    const analysis = analyzeForTool({
      tracks: EXAMPLE_SET,
      source: "rekordbox",
      playlistName: EXAMPLE_SET_NAME,
    })

    expect(EXAMPLE_SET).toHaveLength(12)
    expect(analysis.score.toFixed(1)).toBe("4.1")
    expect(analysis.curve.indexOf(Math.max(...analysis.curve))).toBe(3)
    expect(analysis.curve.slice(3, 5)).toEqual([9, 4])
    expect(analysis.problems.harmonicClashes).toBe(1)

    for (const locale of supportedLocales) {
      expect(getSiteCopy(locale).features.capture.caption).toContain("4.1")
      expect(getSiteCopy(locale).features.capture.alt).toContain("4.1")
    }
  })
})

describe("social proof is real or absent", () => {
  it("shows no testimonials section while there is no quote", () => {
    expect(renderToStaticMarkup(createElement(Testimonials, { locale: "en", items: [] }))).toBe("")
  })

  it("never lists a quote without a name and a recorded permission", () => {
    for (const item of TESTIMONIALS) {
      expect(item.quote.trim()).not.toBe("")
      expect(item.name.trim()).not.toBe("")
      expect(item.permission.trim()).not.toBe("")
    }
  })

  it("renders a quote with who said it, in the language they said it", () => {
    const html = renderToStaticMarkup(
      createElement(Testimonials, {
        locale: "en",
        items: [
          {
            quote: "Texto de prueba",
            quoteLocale: "es",
            name: "Persona de prueba",
            role: { en: "Test role", es: "Rol de prueba" },
            permission: "fixture",
          },
        ],
      })
    )

    expect(html).toContain('lang="es"')
    expect(html).toContain("Persona de prueba")
    expect(html).toContain("Test role")
    expect(html, "the permission note is ours, not the page's").not.toContain("fixture")
  })

  it("points at a founder photo exactly when the file is there", () => {
    const files = existsSync(publicFile("landing")) ? readdirSync(publicFile("landing")) : []
    const onDisk = files.filter((file) => file.startsWith("founder."))

    expect(onDisk.map((file) => `/landing/${file}`)).toEqual(FOUNDER.photo ? [FOUNDER.photo] : [])
  })
})

describe("the free promise is made once", () => {
  // Three times on the old page. The FAQ answers "how much does it cost" and
  // names the free plan there; the promise that it stays free is `teaserBody`'s.
  it.each(supportedLocales)("only where the plans are introduced (%s)", (locale) => {
    const copy = getSiteCopy(locale)
    const forever =
      /forever|permanently|stay free|always (will|free)|don.t unlock|para siempre|siempre gratis|lo van a seguir siendo|siempre lo va a haber|no lo desbloquean/i
    const landing = strings({
      hero: copy.hero,
      features: copy.features,
      how: copy.how,
      loop: copy.loop,
      story: copy.story,
      faq: copy.faq,
      cta: copy.cta,
      teaserTitle: copy.pricing.teaserTitle,
      teaserBody: copy.pricing.teaserBody,
    }).filter((text) => forever.test(text))

    expect(landing).toEqual([copy.pricing.teaserBody])
  })

  it.each(supportedLocales)("and nobody is 'onboarding early users' any more (%s)", (locale) => {
    expect(strings(getSiteCopy(locale)).join("\n")).not.toMatch(/early users/i)
  })
})

describe("the file on its way from the landing to the tool", () => {
  it("arrives once", () => {
    const file = new File(["#EXTM3U"], "set.m3u8")
    handOffFile(file)

    expect(takeHandedOffFile()).toBe(file)
    expect(takeHandedOffFile()).toBeNull()
  })

  it("never touches storage: the promise is that it stays in the browser's memory", () => {
    const storage = { setItem: vi.fn(), getItem: vi.fn(), removeItem: vi.fn() }
    vi.stubGlobal("localStorage", storage)
    vi.stubGlobal("sessionStorage", storage)

    handOffFile(new File(["x"], "set.csv"))
    takeHandedOffFile()

    expect(storage.setItem).not.toHaveBeenCalled()
  })
})
