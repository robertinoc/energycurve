import { expect, test } from "@playwright/test"

import { accountFor, skipReason } from "./helpers/accounts"

/**
 * A signed-in account that isn't an admin gets the redirect to its dashboard
 * and nothing else: the answer itself carries no part of the page. A browser
 * follows the redirect and never shows that body, so it is read directly.
 */

const free = accountFor("free")

const PAGES: Array<[path: string, heading: string]> = [
  ["/backstage", "How these are counted"],
  ["/backstage/revenue", "Revenue</h1>"],
  ["/backstage/origin", "Origin</h1>"],
  ["/backstage/audience", "Audience</h1>"],
  ["/backstage/operations", "Operations</h1>"],
  ["/backstage/opportunities", "Opportunities</h1>"],
  ["/backstage/ai-usage", "Smart orderings made by the AI"],
  ["/backstage/analytics", "Product metrics from PostHog"],
  ["/backstage/year/2026", "Month by month"],
  ["/backstage/year/2026/report", "What each number is"],
]

for (const [path, text] of PAGES) {
  test(`${path} answers a non-admin with a bare redirect`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "auth-free", "Runs once, as the FREE account.")
    test.skip(!free, skipReason("free"))

    const response = await page.request.get(path, { maxRedirects: 0 })

    expect(response.status()).toBe(307)
    expect(response.headers()["location"]).toMatch(/\/dashboard$/)
    expect((await response.text()).includes(text), "the page's own text is in the answer").toBe(
      false
    )
  })
}
