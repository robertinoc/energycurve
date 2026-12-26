import { expect, test } from "@playwright/test"

/**
 * The public landing as a place to act, not only to read (26/12/2026): what the
 * first screen shows, and that its main action lands in the free tool.
 */

/**
 * The page navigates at once; what varies is the answer. The local server gives
 * it in 2 ms on its own and took 4.9 s while it booted next to six browsers.
 */
const NAVIGATION = { timeout: 15_000 }

const PAGES = [
  { path: "/", tool: "/tools/energy-curve" },
  { path: "/es", tool: "/es/herramientas/curva-de-energia" },
] as const

const EXPORT = {
  name: "warmup.csv",
  mimeType: "text/csv",
  buffer: Buffer.from(
    ["title,artist,bpm,key,energy", "One,A,120,8A,3", "Two,B,122,9A,5", "Three,C,124,9A,8"].join("\n")
  ),
}

for (const { path, tool } of PAGES) {
  test.describe(`the landing's first screen (${path})`, () => {
    test("title and action are on it, on a phone too", async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 })
      await page.goto(path)

      // The install banner takes the last 130 px of a phone's screen, so what
      // counts as "on the first screen" is what sits above it.
      const visible = 844 - 130
      const bottomOf = async (locator: ReturnType<typeof page.locator>) => {
        const box = await locator.boundingBox()
        expect(box).not.toBeNull()
        return box!.y + box!.height
      }

      expect(await bottomOf(page.locator("main h1"))).toBeLessThan(visible / 2)
      const box = page.getByTestId("hero-tool")
      expect(await bottomOf(box.locator("label"))).toBeLessThan(visible)
      expect(await bottomOf(box.getByRole("link"))).toBeLessThan(visible)

      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
        "no horizontal scroll"
      ).toBeLessThanOrEqual(0)
    })

    test("a file chosen here opens already analysed in the tool", async ({ page }) => {
      const uploads: string[] = []
      page.on("request", (request) => {
        if (request.method() !== "GET") uploads.push(request.postData() ?? "")
      })

      await page.goto(path)
      await page.locator("#hero-tool-file").setInputFiles(EXPORT)

      await expect(page).toHaveURL(new RegExp(`${tool}$`), NAVIGATION)
      await expect(page.getByTestId("tool-result")).toBeVisible()
      expect(uploads.join("\n"), "the tracklist stayed in the browser").not.toContain("Three")
    })

    test("the example set opens already analysed", async ({ page }) => {
      await page.goto(path)
      await page.getByTestId("hero-tool").getByRole("link").click()

      await expect(page).toHaveURL(new RegExp(`${tool}#example$`), NAVIGATION)
      // The same number the picture on the landing shows.
      await expect(page.getByTestId("tool-score")).toHaveText("4.1")
    })

    test("a file dropped on the box does the same as choosing it", async ({ page }) => {
      await page.goto(path)
      // The drop handler is React's, so wait for React.
      await page.waitForFunction(() => {
        const node = document.querySelector('[data-testid="hero-tool"]')
        return !!node && Object.keys(node).some((key) => key.startsWith("__reactProps"))
      })

      const transfer = await page.evaluateHandle((text) => {
        const data = new DataTransfer()
        data.items.add(new File([text], "warmup.csv", { type: "text/csv" }))
        return data
      }, EXPORT.buffer.toString())
      await page.getByTestId("hero-tool").dispatchEvent("drop", { dataTransfer: transfer })

      await expect(page.getByTestId("tool-result")).toBeVisible()
    })
  })
}

test("the old section addresses still land on the page", async ({ page }) => {
  await page.goto("/")

  for (const id of ["how-it-works", "features", "loop", "pricing", "story", "faq", "contact"]) {
    await expect(page.locator(`#${id}`), `#${id}`).toHaveCount(1)
  }
})
