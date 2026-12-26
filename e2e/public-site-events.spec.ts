import { gunzipSync } from "node:zlib"

import { expect, test, type Page } from "@playwright/test"

/**
 * The public site's events, read off the wire: with a real build, a real SDK
 * and a PostHog that answers. Needs NEXT_PUBLIC_POSTHOG_KEY and _HOST in the
 * build, as CI has; see TOOL.3 in banco-public.spec.ts for the browser disguise.
 */

test.use({
  userAgent:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36",
})

// CI's PostHog is port 9, and WebKit refuses that port before the test can answer
// for it. On 26/12/2026 these passed on mobile-safari with a build pointed at
// another port, so it is the port that is skipped here, not the browser's behaviour.
test.skip(
  ({ browserName }) =>
    browserName !== "chromium" && /:9$/.test(process.env.NEXT_PUBLIC_POSTHOG_HOST ?? ":9"),
  "WebKit blocks port 9"
)

interface Sent {
  event: string
  properties: Record<string, unknown>
}

function readBatch(buffer: Buffer | null): Sent[] {
  if (!buffer) return []
  const raw = buffer[0] === 0x1f && buffer[1] === 0x8b ? gunzipSync(buffer) : buffer
  let text = raw.toString("utf8")
  if (text.startsWith("data=")) {
    text = Buffer.from(decodeURIComponent(text.slice(5)), "base64").toString("utf8")
  }

  try {
    const parsed = JSON.parse(text)
    const list = Array.isArray(parsed) ? parsed : (parsed.batch ?? [parsed])
    return list.filter((item: Sent) => typeof item?.event === "string")
  } catch {
    return []
  }
}

async function listen(page: Page) {
  const sent: Sent[] = []
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "webdriver", { get: () => false })
    Object.defineProperty(navigator, "userAgentData", { get: () => undefined, configurable: true })
  })
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "http://127.0.0.1:9"
  await page.route(`${host}/**`, async (route) => {
    sent.push(...readBatch(route.request().postDataBuffer()))
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: '{"status":1}',
    })
  })

  const has = (event: string, properties: Record<string, unknown>) =>
    expect
      .poll(
        () =>
          sent.some(
            (item) =>
              item.event === event &&
              Object.entries(properties).every(([key, value]) => item.properties[key] === value)
          ),
        { message: `${event} ${JSON.stringify(properties)}`, timeout: 15_000 }
      )
      .toBe(true)

  return { sent, has }
}

const accept = (page: Page) =>
  page.getByRole("button", { name: /^(Yes, count it|Sí, contála)$/ }).click()
const decline = (page: Page) =>
  page.getByRole("button", { name: /^(No, thanks|No, gracias)$/ }).click()

test("the landing reports the sections read, the question opened and the plan pressed", async ({
  page,
}) => {
  const { sent, has } = await listen(page)
  await page.goto("/es")
  await accept(page)

  await has("section_view", { page: "landing", section: "hero", position: 1, locale: "es" })
  await page.locator("#story").scrollIntoViewIfNeeded()
  await has("section_view", { page: "landing", section: "story", position: 5 })

  await page.locator("#faq summary").first().click()
  await has("faq_open", { page: "landing", question: "what-it-does", locale: "es" })

  await page.locator('#pricing a[href="/es/pricing"]').nth(1).click()
  await has("plan_click", { page: "landing", plan: "pro" })

  // Once per load, however long someone stays on it.
  expect(
    sent.filter((item) => item.event === "section_view" && item.properties.section === "hero")
  ).toHaveLength(1)
})

test("the hero reports each button, and a file by how it came in and nothing else", async ({
  page,
}) => {
  const { sent, has } = await listen(page)
  await page.goto("/")
  await accept(page)

  const chooser = page.waitForEvent("filechooser")
  await page.locator('label[for="hero-tool-file"]').click()
  await (await chooser).setFiles({
    name: "Secret Warehouse Night.m3u8",
    mimeType: "audio/x-mpegurl",
    buffer: Buffer.from("#EXTM3U\n#EXTINF:300,Artist - Title\n/a.mp3\n#EXTINF:300,B - C\n/b.mp3\n"),
  })
  await has("hero_click", { button: "choose_file" })
  await has("hero_tool_used", { method: "picked" })
  expect(sent.filter((item) => item.event === "hero_click")).toHaveLength(1)
  expect(JSON.stringify(sent)).not.toContain("Secret Warehouse")

  await page.goto("/")
  await page.getByTestId("hero-tool").getByRole("link").click()
  await has("hero_click", { button: "example" })
})

test("/pricing reports the interval and the plan with it", async ({ page }) => {
  const { sent, has } = await listen(page)
  await page.route("**/api/billing/checkout", (route) => route.fulfill({ status: 500, body: "{}" }))
  await page.goto("/pricing")
  await accept(page)

  await page.getByRole("button", { name: /^Monthly/ }).click()
  await page.getByRole("button", { name: /^Yearly/ }).click()
  await has("billing_interval_change", { interval: "yearly" })
  expect(sent.filter((item) => item.event === "billing_interval_change")).toHaveLength(1)

  await page.getByRole("button", { name: "Get PRO", exact: true }).click()
  await has("plan_click", { page: "pricing", plan: "pro", interval: "yearly" })

  await page.locator("#faq summary").first().click()
  await has("faq_open", { page: "pricing", question: "cancel" })
  await has("section_view", { page: "pricing", section: "faq", position: 4 })
})

test("the analytics code itself waits for a yes", async ({ page }) => {
  // An option name only the SDK's bundle contains; our code never mentions it.
  const sdk = "opt_out_capturing_by_default"
  let downloads = 0
  page.on("response", async (response) => {
    if (response.url().includes("/_next/static/") && response.url().endsWith(".js")) {
      if ((await response.text().catch(() => "")).includes(sdk)) downloads += 1
    }
  })

  await page.goto("/", { waitUntil: "networkidle" })
  expect(downloads).toBe(0)

  await accept(page)
  // Not vacuous: the same search finds it once it is allowed in.
  await expect.poll(() => downloads).toBe(1)
})

test("a no in the banner sends nothing at all", async ({ page }) => {
  const { sent } = await listen(page)
  await page.goto("/")
  await decline(page)

  await page.locator("#faq").scrollIntoViewIfNeeded()
  await page.locator("#faq summary").first().click()
  // Longer than the dwell plus the SDK's own three-second batch.
  await page.waitForTimeout(5_000)

  expect(sent).toEqual([])
})
