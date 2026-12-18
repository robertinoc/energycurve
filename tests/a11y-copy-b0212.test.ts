import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"

import { describe, expect, it } from "vitest"

import { LOGO_HOME_LABEL } from "@/lib/content/brand-copy"
import { syncDocumentLang } from "@/lib/content/site-locale"
import { SPLIT_COPY } from "@/lib/playlists/split-copy"

/**
 * Banco B0212.3, the accessibility and copy details the 02/12 run found:
 * hidden labels, the logo's name, and `<html lang>`. The singular «1 tema» is
 * tests/analysis-copy.test.ts, «fixActionTemplate (singular wording)».
 *
 * What a browser can see on a public page — the logo link on /es and the
 * others, `lang` on /login with the Spanish cookie — is also asserted for real
 * in e2e/banco-public.spec.ts. This file holds the half behind a login (the
 * dashboard, the split result) and the rules that keep the next page honest.
 */

const ROOT = process.cwd()

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })
}

const source = (path: string) => readFileSync(join(ROOT, path), "utf8")

const TSX = [...walk(join(ROOT, "app")), ...walk(join(ROOT, "components"))]
  .filter((path) => path.endsWith(".tsx"))
  .map((path) => relative(ROOT, path))

describe("the split result's hidden labels (banco B0212.3)", () => {
  it("are translated", () => {
    expect(SPLIT_COPY.tracksLabel).toEqual({ en: "Tracks", es: "Temas" })
    expect(SPLIT_COPY.durationLabel).toEqual({ en: "Duration", es: "Duración" })
  })

  it("are the ones the set cards render", () => {
    const page = source("app/(en)/dashboard/playlists/split/page.tsx")

    expect(page).toContain('<dt className="sr-only">{SPLIT_COPY.tracksLabel[locale]}</dt>')
    expect(page).toContain('<dt className="sr-only">{SPLIT_COPY.durationLabel[locale]}</dt>')
  })

  it("no screen-reader-only text is written by hand in a page that has a locale", () => {
    // The class of the bug: an English literal inside `sr-only`, invisible to
    // anyone reading the Spanish page. Backstage is English-only by design.
    const literal =
      /<(span|dt|dd|p|caption|label|div|h[1-6]|legend)\s+className="sr-only"\s*>\s*[A-Za-zÁÉÍÓÚáéíóúñ]/

    const offenders = TSX.filter(
      (path) =>
        !path.includes("backstage") &&
        /\blocale\b/.test(source(path)) &&
        literal.test(source(path))
    )

    expect(offenders).toEqual([])
  })
})

describe("the logo link's name (banco B0212.3)", () => {
  it("says where it goes, in each language", () => {
    expect(LOGO_HOME_LABEL).toEqual({ en: "EnergyCurve home", es: "EnergyCurve, inicio" })
  })

  it("is never written by hand", () => {
    // Four headers had aria-label="EnergyCurve home" on Spanish pages too.
    const handWritten = TSX.filter((path) =>
      /aria-label=["'{`]+EnergyCurve(,| )(home|inicio)/.test(source(path))
    )

    expect(handWritten).toEqual([])
  })

  it("is set on every link that wraps the logo", () => {
    // A link whose content is the logo is named by the mark and the wordmark
    // — «EnergyCurve mark ENERGYCURVE» — unless it carries the label.
    // `(?:=>|[^>])*` so an arrow function in an attribute doesn't end the tag.
    const wrapped = /<(Link|a)\b((?:=>|[^>])*)>\s*<EnergyCurveLogo\b/g
    let links = 0

    for (const path of TSX) {
      for (const match of source(path).matchAll(wrapped)) {
        links += 1
        expect(match[2], `${path}: a logo link without its name`).toContain(
          "aria-label={LOGO_HOME_LABEL[locale]}"
        )
      }
    }

    // The landing, pricing, install, the content shell, the two reference
    // pages, the legal pages and the dashboard's two: the loop found them.
    expect(links).toBeGreaterThanOrEqual(9)
  })
})

describe("<html lang> on the pages that take their language from the cookie (banco B0212.3)", () => {
  it("is set to the page's language, and put back when the page goes", () => {
    const root = { lang: "en" }

    const restore = syncDocumentLang(root, "es")
    expect(root.lang).toBe("es")

    restore()
    expect(root.lang).toBe("en")
  })

  it("is corrected on every page of the English tree that reads the cookie", () => {
    // Under app/(en) the server always sends lang="en". Any page there that
    // renders in the cookie's language has to correct it: the dashboard does
    // it once in its layout, login and signup in PasswordAuthPage.
    const readsCookie = TSX.filter(
      (path) =>
        path.startsWith("app/(en)/") &&
        /\/(page|layout|not-found)\.tsx$/.test(path) &&
        source(path).includes("getRequestLocale()")
    )
    expect(readsCookie.length).toBeGreaterThanOrEqual(10)

    expect(source("app/(en)/dashboard/layout.tsx")).toContain("<DocumentLang locale={locale} />")
    expect(source("components/auth/password-auth-page.tsx")).toContain(
      "<DocumentLang locale={locale} />"
    )

    const uncorrected = readsCookie.filter(
      (path) =>
        !path.startsWith("app/(en)/dashboard/") &&
        !source(path).includes("<DocumentLang locale={locale} />") &&
        !source(path).includes("<PasswordAuthPage")
    )

    expect(uncorrected).toEqual([])
  })
})
