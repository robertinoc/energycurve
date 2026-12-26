/**
 * LCP with the network and the CPU really slowed down: 1.6 Mbps, 150 ms of
 * latency, CPU x4. Prints the median, each run, and which element it was.
 *
 *   npm run build && node scripts/measure-lcp.mjs                  # / and /es
 *   node scripts/measure-lcp.mjs --runs 5 /pricing /es/blog/<slug>
 *   node scripts/measure-lcp.mjs --base https://energycurve.app    # passive read
 *   node scripts/measure-lcp.mjs --desktop
 *
 * Why this and not only Lighthouse: the repo's budgets use Lighthouse's
 * simulation, and against a local server it overstates this site. See
 * docs/qa/lighthouse-budgets.md, 26/12/2026. The consent question is never
 * answered, so nothing is sent to analytics, on production either.
 */
import { spawn } from "node:child_process"

import { chromium } from "@playwright/test"

const args = process.argv.slice(2)
const option = (name, fallback) => {
  const at = args.indexOf(`--${name}`)
  return at === -1 ? fallback : args.splice(at, 2)[1]
}
const flag = (name) => {
  const at = args.indexOf(`--${name}`)
  return at !== -1 && Boolean(args.splice(at, 1))
}

const PORT = 3021
const base = option("base", `http://127.0.0.1:${PORT}`)
const runs = Number(option("runs", "3"))
const device = flag("desktop")
  ? { viewport: { width: 1440, height: 900 } }
  : { viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75, isMobile: true, hasTouch: true }
const paths = args.length > 0 ? args : ["/", "/es"]

const server = base.startsWith("http://127.0.0.1")
  ? spawn("node_modules/.bin/next", ["start", "--port", String(PORT)], { stdio: "ignore" })
  : null
const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]

async function waitForServer() {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if ((await fetch(`${base}/robots.txt`).catch(() => null))?.ok) return
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  throw new Error(`${base} doesn't answer. Is there a build?`)
}

async function measure(browser, path) {
  const context = await browser.newContext(device)
  const page = await context.newPage()
  const cdp = await context.newCDPSession(page)
  await cdp.send("Network.enable")
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 150,
    downloadThroughput: 1_600_000 / 8,
    uploadThroughput: 750_000 / 8,
  })
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 })
  await page.addInitScript(() => {
    window.__lcp = []
    new PerformanceObserver((list) => {
      for (const { startTime, element } of list.getEntries()) {
        const text = (element?.textContent ?? "").trim().slice(0, 50)
        window.__lcp.push({ at: startTime, what: `${element?.tagName ?? "?"} «${text}»` })
      }
    }).observe({ type: "largest-contentful-paint", buffered: true })
  })
  await page.goto(base + path, { waitUntil: "load" })
  // Whatever hydration adds, the consent banner above all, paints in here.
  await page.waitForTimeout(2500)

  const result = await page.evaluate(() => {
    const load = performance.getEntriesByType("navigation")[0].loadEventEnd
    const early = performance.getEntriesByType("resource").filter((entry) => entry.startTime < load)
    return {
      fcp: performance.getEntriesByName("first-contentful-paint")[0].startTime,
      load,
      kb: early.reduce((sum, entry) => sum + entry.transferSize, 0) / 1024,
      lcp: window.__lcp.at(-1),
    }
  })
  await context.close()

  return result
}

let browser
try {
  await waitForServer()
  browser = await chromium.launch()
  for (const path of paths) {
    await fetch(base + path)
    const results = []
    for (let run = 0; run < runs; run += 1) results.push(await measure(browser, path))
    const pick = (read) => Math.round(median(results.map(read)))
    console.log(
      `${path}  LCP ${pick((r) => r.lcp.at)} ms (${results.map((r) => Math.round(r.lcp.at)).join("/")})` +
        `  FCP ${pick((r) => r.fcp)}  load ${pick((r) => r.load)}  ${pick((r) => r.kb)} kB before load`
    )
    console.log(`    ${results[0].lcp.what}`)
  }
} finally {
  await browser?.close()
  server?.kill()
}
