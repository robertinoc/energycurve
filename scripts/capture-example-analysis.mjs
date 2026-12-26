/**
 * Takes the landing's picture of the product: the free tool's own reading of
 * the example set, in both languages, as WebP.
 *
 *   npm run build && npx next start --port 3010
 *   node scripts/capture-example-analysis.mjs http://127.0.0.1:3010
 *
 * It is a crop of the running page and nothing else: no element is hidden,
 * moved or restyled first. `sharp` comes with Next, it is not a dependency of ours. Two crops, because the wide one is unreadable at the
 * width of a phone. Prints each file's size; `width` and `height` go in
 * `CAPTURES` in components/marketing/landing-sections.tsx if they changed.
 */
import { mkdir } from "node:fs/promises"
import { fileURLToPath } from "node:url"
import { chromium } from "@playwright/test"
import sharp from "sharp"

const base = process.argv[2] ?? "http://127.0.0.1:3010"
const out = fileURLToPath(new URL("../public/landing/", import.meta.url))
const MARGIN = 12

const PAGES = { en: "/tools/energy-curve", es: "/es/herramientas/curva-de-energia" }
const CROPS = [
  // Score, curve, context and what it found.
  { suffix: "", viewport: { width: 700, height: 1500 }, until: "problems" },
  // Score and curve.
  { suffix: "-phone", viewport: { width: 390, height: 1500 }, until: "curve" },
]

await mkdir(out, { recursive: true })
const browser = await chromium.launch()

for (const [locale, path] of Object.entries(PAGES)) {
  for (const crop of CROPS) {
    const context = await browser.newContext({
      viewport: crop.viewport,
      deviceScaleFactor: 2,
      reducedMotion: "reduce",
    })
    // No banner over the picture: this visitor already said no to analytics.
    await context.addInitScript(() =>
      localStorage.setItem("ec.analytics-consent.v1", "denied")
    )
    const page = await context.newPage()
    await page.goto(`${base}${path}#example`)

    const result = page.getByTestId("tool-result")
    await result.waitFor()
    await page.evaluate(() => document.fonts.ready)

    const clip = await result.evaluate(
      (node, { until, margin }) => {
        const curve = node.querySelector('[data-testid="tool-curve"]').parentElement
        const last = until === "curve" ? curve : curve.nextElementSibling.nextElementSibling
        const box = node.getBoundingClientRect()

        return {
          x: Math.floor(box.left - margin),
          y: Math.floor(box.top + scrollY - margin),
          width: Math.ceil(box.width + margin * 2),
          height: Math.ceil(last.getBoundingClientRect().bottom - box.top + margin * 2),
        }
      },
      { until: crop.until, margin: MARGIN }
    )

    const png = await page.screenshot({ clip, fullPage: true })
    const file = `${out}example-analysis-${locale}${crop.suffix}.webp`
    const info = await sharp(png).webp({ quality: 82 }).toFile(file)
    console.log(`${file} ${info.width}x${info.height} ${Math.round(info.size / 1024)} KB`)
    await context.close()
  }
}

await browser.close()
