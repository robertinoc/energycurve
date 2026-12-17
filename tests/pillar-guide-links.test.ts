import { describe, expect, it } from "vitest"

import { listPosts } from "@/lib/blog/posts"
import { GUIDES } from "@/lib/content/guides/guides"
import { guidePath } from "@/lib/content/glossary/paths"
import type { SiteLocale } from "@/lib/content/site-copy"

/**
 * The articles link the pillar guide, in both languages.
 *
 * Spanish first (lote 21): one of nine did. English followed on 16/12/2026:
 * one of fifteen did, so the English guide had three inbound links to the
 * Spanish one's eight. The guide is the site's main content asset, and the
 * articles that discuss the curve's shape, its scale or reading it are where a
 * reader goes next. The link sits in the body, where the text already talks
 * about it — not in a block at the end.
 */

const guide = GUIDES.find((g) => g.id === "curva-de-energia")!

/**
 * Left out on purpose: these are about moving files between programs, and
 * nothing in them is about the curve. A link there would be filler. The same
 * three articles in each language — the English ones are their twins.
 */
const NOT_ABOUT_THE_CURVE: Record<SiteLocale, Set<string>> = {
  es: new Set([
    "exportar-playlist-de-traktor-a-rekordbox",
    "exportar-playlist-de-rekordbox-a-usb",
    "crates-de-serato-y-rekordbox",
  ]),
  en: new Set([
    "export-traktor-playlist-to-rekordbox",
    "rekordbox-export-playlist-to-usb-greyed-out",
    "serato-crates-and-rekordbox",
  ]),
}

for (const locale of ["es", "en"] as const) {
  describe(`the ${locale} articles link the energy-curve guide`, () => {
    const posts = listPosts(locale)
    const href = guidePath(guide, locale)
    const exceptions = NOT_ABOUT_THE_CURVE[locale]

    it("the list of exceptions names real articles", () => {
      const slugs = new Set(posts.map((p) => p.slug))
      for (const slug of exceptions) expect(slugs.has(slug), slug).toBe(true)
    })

    for (const post of posts.filter((p) => !exceptions.has(p.slug))) {
      it(post.slug, () => {
        expect(JSON.stringify(post.blocks)).toContain(`"href":"${href}"`)
      })
    }
  })
}
