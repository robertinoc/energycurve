import { expect, test, type Page } from "@playwright/test"

import { AUDIO_FILES, INVALID_FILE, PLAYLIST_FILES } from "../tests/fixtures/picked-files"
import { accountFor, skipReason } from "./helpers/accounts"

/**
 * The dashboard's import form with a session. Nothing is submitted: what is
 * under test is that each file is read and accepted by the form.
 */
function onlyPro(project: string) {
  test.skip(!/^(auth-pro|phone-)/.test(project), "Once per engine is enough.")
  test.skip(accountFor("pro") === null, skipReason("pro"))
}

const file = ({ name, buffer }: { name: string; buffer: Buffer }) => ({
  name,
  mimeType: "application/octet-stream",
  buffer,
})

async function open(page: Page) {
  await page.goto("/dashboard/playlists")
  await page.waitForLoadState("networkidle")
}

test("the import form reads every DJ format", async ({ page }, testInfo) => {
  onlyPro(testInfo.project.name)
  await open(page)

  const input = page.locator("#import-file")
  const form = page.locator("form").filter({ has: input })

  if (testInfo.project.name === "phone-iphone") {
    await expect(input).not.toHaveAttribute("accept", /./)
  }

  for (const sample of PLAYLIST_FILES) {
    await input.setInputFiles(file(sample))
    await expect(form, sample.name).toContainText(/Ready to import · 6|Listo para importar · 6/)
  }

  await input.setInputFiles(file(INVALID_FILE))
  await expect(form).toContainText(/Rekordbox XML, TXT|XML, TXT y M3U8/)
  await expect(form.locator('button[type="submit"]')).toBeDisabled()
})

test("the audio tab takes every audio format, several at once", async ({ page }, testInfo) => {
  onlyPro(testInfo.project.name)
  await open(page)

  await page.getByRole("tab").nth(1).click()
  const odd = { name: "Artist - Copy.mp3 1", buffer: AUDIO_FILES[0].buffer }
  await page.locator("#audio-import-files").setInputFiles([...AUDIO_FILES, odd].map(file))

  for (const title of [...AUDIO_FILES.map((sample) => /Sample \w+/.exec(sample.name)![0]), "Copy"]) {
    await expect(page.locator(`input[value="${title}"], :text-is("${title}")`).first()).toBeVisible()
  }
})
