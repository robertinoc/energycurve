import localFont from "next/font/local"
import type { CSSProperties } from "react"

/**
 * The three brand fonts, served from this repository instead of from Google.
 *
 * They used to come from `next/font/google`, which downloads them from
 * fonts.googleapis.com **during the build**. When Google did not answer, the
 * whole build failed — not just the typography — and that was one of the
 * recurring red runs in CI (see docs/ci.md). The files and every value here
 * are the ones `next/font/google` produced on 16/12/2026, so nothing about the
 * rendered page changes: same families, same weights, `display: swap`, same
 * latin `unicode-range`, same fallback metrics.
 *
 * The split, and why it is a split:
 *
 * - The **latin** file of each family goes through `next/font/local`, which
 *   hashes it into /_next/static/media and preloads it, except Space Mono (see
 *   below). That is the only subset the site's own copy needs.
 * - The other subsets (latin-ext, vietnamese, and for Manrope also greek and
 *   cyrillic) are in ./fonts/subsets.css as "<Family> Ext", each with its own
 *   `unicode-range`, so a browser downloads one only for a track title that
 *   uses it. `next/font/local` cannot give each file its own range.
 * - The fallback faces ("<Family> Fallback", Arial with size and ascent
 *   overrides) are also in subsets.css, copied from the Google output, so the
 *   swap does not shift the layout any more than it did.
 *
 * The values are literals because the font loader is compiled at build time
 * and accepts nothing else.
 *
 * Licence: SIL Open Font License 1.1, texts in ./fonts/OFL-*.txt.
 */

const manropeLatin = localFont({
  src: [
    { path: "./fonts/manrope-latin.woff2", weight: "400", style: "normal" },
    { path: "./fonts/manrope-latin.woff2", weight: "500", style: "normal" },
    { path: "./fonts/manrope-latin.woff2", weight: "600", style: "normal" },
    { path: "./fonts/manrope-latin.woff2", weight: "700", style: "normal" },
    { path: "./fonts/manrope-latin.woff2", weight: "800", style: "normal" },
  ],
  display: "swap",
  adjustFontFallback: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
    },
  ],
})

const spaceGroteskLatin = localFont({
  src: [
    { path: "./fonts/space-grotesk-latin.woff2", weight: "300", style: "normal" },
    { path: "./fonts/space-grotesk-latin.woff2", weight: "400", style: "normal" },
    { path: "./fonts/space-grotesk-latin.woff2", weight: "500", style: "normal" },
    { path: "./fonts/space-grotesk-latin.woff2", weight: "600", style: "normal" },
    { path: "./fonts/space-grotesk-latin.woff2", weight: "700", style: "normal" },
  ],
  display: "swap",
  adjustFontFallback: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
    },
  ],
})

const spaceMonoLatin = localFont({
  src: [
    { path: "./fonts/space-mono-400-latin.woff2", weight: "400", style: "normal" },
    { path: "./fonts/space-mono-700-latin.woff2", weight: "700", style: "normal" },
  ],
  display: "swap",
  // Eyebrows and small labels only. Preloading it put 20 kB ahead of the title
  // and the text people come to read; it is fetched when the page uses it.
  preload: false,
  adjustFontFallback: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
    },
  ],
})

/**
 * The three `--font-*` variables globals.css reads, as an inline style for
 * `<html>`. Each stack is: the latin face from `next/font/local`, then the
 * other subsets, then the metric-matched fallback — the order the single
 * Google family resolved in, spelled out.
 */
export const brandFontVariables = {
  "--font-manrope": `${manropeLatin.style.fontFamily}, "Manrope Ext", "Manrope Fallback"`,
  "--font-space-grotesk": `${spaceGroteskLatin.style.fontFamily}, "Space Grotesk Ext", "Space Grotesk Fallback"`,
  "--font-space-mono": `${spaceMonoLatin.style.fontFamily}, "Space Mono Ext", "Space Mono Fallback"`,
} as CSSProperties
