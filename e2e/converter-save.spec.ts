import { readFileSync } from "node:fs"

import { expect, test } from "@playwright/test"

import { asTraktorNml, syntheticPlaylist } from "../tests/fixtures/playlists"

/** An iPhone gets the share sheet, with the same bytes a computer downloads. */
// NML in: the M3U8 it produces has nothing random in it (an NML gets a new UUID).
const NML = asTraktorNml(syntheticPlaylist({ length: 4 }))

test("the converted file is shared on an iPhone, byte for byte", async ({ page }) => {
  const convert = async () => {
    await page.goto("/tools/traktor-rekordbox-converter")
    await page.waitForLoadState("networkidle")
    await page.getByTestId("converter-file-input").setInputFiles({
      name: "set.nml",
      mimeType: "text/xml",
      buffer: Buffer.from(NML),
    })
  }

  await convert()
  const download = page.waitForEvent("download")
  await page.getByTestId("converter-download").first().click()
  const downloaded = readFileSync(await (await download).path())

  await page.addInitScript(() => {
    Object.defineProperty(navigator, "platform", { get: () => "iPhone" })
    Object.defineProperty(navigator, "canShare", { value: () => true })
    Object.defineProperty(navigator, "share", {
      value: async ({ files }: { files: File[] }) => {
        const bytes = new Uint8Array(await files[0].arrayBuffer())
        ;(window as unknown as { shared: number[] }).shared = [...bytes]
      },
    })
  })
  await convert()
  await page.getByTestId("converter-download").first().click()

  await expect
    .poll(() => page.evaluate(() => (window as unknown as { shared?: number[] }).shared))
    .toEqual([...downloaded])
})
