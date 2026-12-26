import { expect, test } from "@playwright/test"

import { PAGE_LAST_MODIFIED } from "../lib/content/page-metadata"
import { localizedPath } from "../lib/content/locale-routing"

/**
 * Every public page is served ready-made, not rendered per visit. Until
 * 26/12/2026 none was: see app/not-found.tsx.
 */
test("no public page is rendered per request", async ({ request, browserName }) => {
  test.skip(browserName !== "chromium", "a property of the server, not the browser")

  const paths = Object.keys(PAGE_LAST_MODIFIED).flatMap((path) => [
    path,
    localizedPath(path as "/", "es"),
  ])
  expect(paths).toContain("/")
  expect(paths).toContain("/es")

  const dynamic: string[] = []
  for (const path of new Set(paths)) {
    const response = await request.get(path)
    expect(response.status(), path).toBe(200)
    if (!response.headers()["x-nextjs-prerender"]?.startsWith("1")) dynamic.push(path)
  }

  expect(dynamic).toEqual([])

  // Not vacuous: a page that does read the request doesn't carry the header.
  expect((await request.get("/login")).headers()["x-nextjs-prerender"]).toBeUndefined()

  // A future date schedules an article, so what lists them can't be kept for good.
  for (const path of ["/blog", "/es/blog", "/llms.txt"]) {
    expect((await request.get(path)).headers()["cache-control"], path).toContain("s-maxage=3600")
  }
})

/**
 * The largest thing painted has to be the page, not the consent banner. The
 * banner can only exist after hydration, so whenever it is the largest element
 * the LCP waits for all the JavaScript: 3.1 s instead of 1.1 s on a slow phone.
 * It wins by size, so a shorter headline or a longer banner can bring it back.
 */
for (const path of ["/", "/es", "/pricing", "/es/pricing", "/es/blog/antes-de-tocar-no-despues"]) {
  test(`the largest paint on a phone is the page's own content (${path})`, async ({
    browser,
    browserName,
    baseURL,
  }) => {
    test.skip(browserName !== "chromium", "only Chromium reports the element")

    const context = await browser.newContext({
      baseURL,
      viewport: { width: 412, height: 823 },
      deviceScaleFactor: 1.75,
    })
    const page = await context.newPage()
    await page.addInitScript(() => {
      const seen: { banner: boolean; text: string }[] = []
      Object.assign(window, { __lcp: seen })
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const element = (entry as unknown as { element: Element | null }).element
          seen.push({
            banner: Boolean(element && !element.closest("main")),
            text: (element?.textContent ?? "").trim().slice(0, 60),
          })
        }
      }).observe({ type: "largest-contentful-paint", buffered: true })
    })

    await page.goto(path)
    await expect(page.getByRole("button", { name: /^(Yes, count it|Sí, contála)$/ })).toBeVisible()
    // The banner's paint is reported on the frame after it shows.
    await page.waitForTimeout(500)

    const seen = await page.evaluate(
      () => (window as unknown as { __lcp: { banner: boolean; text: string }[] }).__lcp
    )
    expect(seen.length).toBeGreaterThan(0)
    expect(seen.at(-1)!.banner, seen.at(-1)!.text).toBe(false)
    await context.close()
  })
}
