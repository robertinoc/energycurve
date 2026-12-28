import { expect, test, type Page } from "@playwright/test"

import { CONVERTER_FILES, INVALID_FILE, PLAYLIST_FILES } from "../tests/fixtures/picked-files"

/**
 * The three public pickers, on a computer and on a phone.
 *
 * `setInputFiles` does not reproduce a system picker greying a file out, so what
 * a phone needs is asserted on the attribute: iOS gets no filter at all.
 */
const IOS_PROJECTS = /mobile-safari/

async function expectFilter(page: Page, selector: string, project: string) {
  const input = page.locator(selector)

  if (IOS_PROJECTS.test(project)) {
    await expect(input).not.toHaveAttribute("accept", /./)
  } else {
    await expect(input).toHaveAttribute("accept", /\.m3u8/)
  }
}

const file = ({ name, buffer }: { name: string; buffer: Buffer }) => ({
  name,
  mimeType: "application/octet-stream",
  buffer,
})

test("the converter takes every name a phone gives a playlist", async ({ page }, testInfo) => {
  await page.goto("/tools/traktor-rekordbox-converter")
  await page.waitForLoadState("networkidle")

  const input = '[data-testid="converter-file-input"]'
  await expectFilter(page, input, testInfo.project.name)

  for (const sample of CONVERTER_FILES) {
    await page.locator(input).setInputFiles(file(sample))
    await expect(page.getByTestId("converter-result"), sample.name).toBeVisible()
    await page.getByTestId("converter-reset").click()
  }

  await page.locator(input).setInputFiles(file(INVALID_FILE))
  await expect(page.getByTestId("converter-error")).toContainText(/\.nml.*\.m3u8/)
})

test("the energy tool reads every format", async ({ page }, testInfo) => {
  const input = '[data-testid="tool-file-input"]'

  for (const sample of PLAYLIST_FILES) {
    await page.goto("/tools/energy-curve")
    await page.waitForLoadState("networkidle")
    await expectFilter(page, input, testInfo.project.name)
    await page.locator(input).setInputFiles(file(sample))
    await expect(page.locator(input), sample.name).toHaveCount(0)
  }

  await page.goto("/tools/energy-curve")
  await page.waitForLoadState("networkidle")
  await page.locator(input).setInputFiles(file(INVALID_FILE))
  await expect(page.getByText(/Rekordbox.*Traktor/i).first()).toBeVisible()
})

test("the landing hands a copy-numbered NML to the tool", async ({ page }, testInfo) => {
  await page.goto("/")
  await page.waitForLoadState("networkidle")
  await expectFilter(page, "#hero-tool-file", testInfo.project.name)

  await page.locator("#hero-tool-file").setInputFiles(
    file(PLAYLIST_FILES.find((sample) => sample.name === "set.nml 4")!)
  )

  await expect(page).toHaveURL(/\/tools\/energy-curve/)
  await expect(page.locator('[data-testid="tool-file-input"]')).toHaveCount(0)
})
