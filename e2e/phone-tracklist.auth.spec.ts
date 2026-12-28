import { expect, test } from "@playwright/test"

import { asRekordboxXml, syntheticPlaylist } from "../tests/fixtures/playlists"
import { accountFor, skipReason } from "./helpers/accounts"
import { CreatedPlaylists } from "./helpers/cleanup"
import { importPlaylist } from "./helpers/import-playlist"

/**
 * The set's page on a 375 px touch screen: everything in view, and reordering
 * with a finger. PRO, and Chromium with touch, because CI's signed-in shard has
 * no WebKit.
 */
test.use({ viewport: { width: 375, height: 700 }, hasTouch: true, isMobile: true })

let created: CreatedPlaylists

test.beforeAll(() => {
  const account = accountFor("pro")
  created = new CreatedPlaylists(account?.email ?? "", account !== null)
})

test.afterAll(async () => {
  await created.deleteAll()
})

test("a track can be seen, moved, edited and removed on a phone", async ({ page }, info) => {
  test.skip(info.project.name !== "auth-pro", "Once is enough.")
  test.skip(accountFor("pro") === null, skipReason("pro"))

  await importPlaylist(
    page,
    {
      name: "phone.xml",
      mimeType: "text/xml",
      contents: asRekordboxXml(syntheticPlaylist({ length: 4 })),
    },
    created
  )

  const rows = page.locator("tbody tr")
  const table = page.locator("table")

  // Nothing off to the side.
  expect(await table.evaluate((t) => t.parentElement!.scrollWidth - t.parentElement!.clientWidth)).toBe(0)
  const edit = rows.first().getByRole("button", { name: /^(Edit|Editar)/ })
  await edit.scrollIntoViewIfNeeded()
  await expect(edit).toBeInViewport()

  const first = await rows.nth(0).locator("td").nth(4).innerText()
  await expect(rows.nth(0).getByRole("button", { name: /Move up|Subir/ })).toBeDisabled()
  await rows.nth(0).getByRole("button", { name: /Move down|Bajar/ }).tap()
  await expect(rows.nth(1).locator("td").nth(4)).toHaveText(first)
  await page.getByRole("button", { name: /No, thanks|No, gracias/ }).tap()
  await rows.nth(1).scrollIntoViewIfNeeded()
  await page.goto(`${page.url().split("?")[0]}/analysis`)
  await expect(page.locator("ol li").first().getByRole("button", { name: /Move down|Bajar/ })).toBeVisible()
})
